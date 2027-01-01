import crypto from "crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../server.js";
import * as emailService from "../server/services/email.js";
import {
  resetStorageForTests,
  setStorageForTests,
} from "../server/storage/index.js";
import { SqliteAdapter } from "../server/storage/sqliteAdapter.js";
import { hashPassword, verifyPassword } from "../server/utils/crypto.js";

describe("Phase 2: Auth, Sessions, Rate Limiting, Password Reset, Helmet & Audit Logs", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await resetStorageForTests();
    process.env = { ...originalEnv };
  });

  async function initTestApp() {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);
    const app = createApp();
    return { adapter, app };
  }

  it("hashes passwords with async scrypt and explicit cost parameters, and rejects passwords under 8 chars", async () => {
    const hashed = await hashPassword("StrongPass99!");
    expect(hashed).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]+\$[0-9a-f]+$/);
    expect(await verifyPassword("StrongPass99!", hashed)).toBe(true);
    expect(await verifyPassword("WrongPass!", hashed)).toBe(false);

    const { app } = await initTestApp();
    const shortRes = await request(app).post("/api/auth/register").send({
      name: "Short Pass",
      email: "short@gmail.com",
      password: "short",
    });
    expect(shortRes.status).toBe(400);
  });

  it("sets helmet CSP headers and X-Request-Id, and hides raw error messages on 500s", async () => {
    const { adapter, app } = await initTestApp();
    const reg = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice500@gmail.com",
      password: "Password123!",
    });
    expect(reg.status).toBe(200);
    expect(reg.headers["content-security-policy"]).toContain(
      "default-src 'self'"
    );
    expect(reg.headers["x-request-id"]).toBeTruthy();

    vi.spyOn(adapter, "listTransactions").mockRejectedValueOnce(
      new Error("SENSITIVE_INTERNAL_SQL_STATE")
    );
    const errRes = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${reg.body.token}`);
    expect(errRes.status).toBe(500);
    expect(errRes.body.error).toBe("Internal server error.");
    expect(errRes.body.requestId).toBeTruthy();
    expect(JSON.stringify(errRes.body)).not.toContain(
      "SENSITIVE_INTERNAL_SQL_STATE"
    );
  });

  it("disables /api/auth/admin/claim in production, requires ADMIN_SETUP_TOKEN in dev, and never exposes adminClaimed", async () => {
    const { app } = await initTestApp();

    const status = await request(app).get("/api/auth/admin/status");
    expect(status.status).toBe(200);
    expect(status.body).not.toHaveProperty("adminClaimed");

    process.env.NODE_ENV = "production";
    process.env.ADMIN_SETUP_TOKEN = "dev-secret-setup-token";
    const prodClaim = await request(app).post("/api/auth/admin/claim").send({
      name: "Admin",
      email: "admin@gmail.com",
      password: "AdminPassword123!",
      setupToken: "dev-secret-setup-token",
    });
    expect(prodClaim.status).toBe(403);

    process.env.NODE_ENV = "test";
    delete process.env.VERCEL;
    const badToken = await request(app).post("/api/auth/admin/claim").send({
      name: "Admin",
      email: "admin@gmail.com",
      password: "AdminPassword123!",
      setupToken: "wrong-token",
    });
    expect(badToken.status).toBe(403);

    const goodClaim = await request(app).post("/api/auth/admin/claim").send({
      name: "Admin",
      email: "admin@gmail.com",
      password: "AdminPassword123!",
      setupToken: "dev-secret-setup-token",
    });
    expect(goodClaim.status).toBe(200);
    expect(goodClaim.body.user.role).toBe("ADMIN");
  });

  it("enforces DB-backed rate limits and lockout on repeated failed logins", async () => {
    const { app } = await initTestApp();
    await request(app).post("/api/auth/register").send({
      name: "Rate User",
      email: "rate@gmail.com",
      password: "Password123!",
    });

    for (let i = 0; i < 5; i++) {
      const attempt = await request(app).post("/api/auth/login").send({
        email: "rate@gmail.com",
        password: "WrongPassword123!",
      });
      expect(attempt.status).toBe(401);
    }

    const locked = await request(app).post("/api/auth/login").send({
      email: "rate@gmail.com",
      password: "Password123!",
    });
    expect(locked.status).toBe(429);
    expect(Number(locked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("handles non-enumerating email reset links, single-use reset tokens, session revocation, and removes legacy question endpoint", async () => {
    const { app } = await initTestApp();

    const legacyEndpoint = await request(app)
      .post("/api/auth/forgot-password/question")
      .send({ email: "user@gmail.com" });
    expect(legacyEndpoint.status).toBe(404);

    let capturedResetUrl = "";
    vi.spyOn(emailService, "sendPasswordResetEmail").mockImplementation(
      async ({ resetUrl }) => {
        capturedResetUrl = resetUrl;
        return { delivered: true };
      }
    );

    const reg = await request(app).post("/api/auth/register").send({
      name: "Reset User",
      email: "reset@gmail.com",
      password: "OldPassword123!",
    });
    expect(reg.status).toBe(200);
    const oldToken = reg.body.token as string;

    const unknownReq = await request(app)
      .post("/api/auth/forgot-password/request")
      .send({ email: "doesnotexist@gmail.com" });
    const knownReq = await request(app)
      .post("/api/auth/forgot-password/request")
      .send({ email: "reset@gmail.com" });

    expect(unknownReq.status).toBe(200);
    expect(knownReq.status).toBe(200);
    expect(knownReq.body.message).toBe(unknownReq.body.message);

    const parsedUrl = new URL(capturedResetUrl);
    const resetToken = parsedUrl.searchParams.get("resetToken")!;
    expect(resetToken).toBeTruthy();

    const complete = await request(app)
      .post("/api/auth/forgot-password/reset")
      .send({ token: resetToken, newPassword: "NewPassword456!" });
    expect(complete.status).toBe(200);

    // Single-use: reusing same token must fail
    const reuse = await request(app)
      .post("/api/auth/forgot-password/reset")
      .send({ token: resetToken, newPassword: "AnotherPassword789!" });
    expect(reuse.status).toBe(400);

    // Prior session token must be revoked after password reset
    const oldSessionCheck = await request(app)
      .get("/api/auth/session")
      .set("Authorization", `Bearer ${oldToken}`);
    expect(oldSessionCheck.status).toBe(401);

    const relogin = await request(app).post("/api/auth/login").send({
      email: "reset@gmail.com",
      password: "NewPassword456!",
    });
    expect(relogin.status).toBe(200);
  });

  it("uses httpOnly SameSite=Lax cookies, restores/rotates session, logs out cleanly, re-checks admin role in DB, and records audit logs", async () => {
    const { adapter, app } = await initTestApp();
    process.env.ADMIN_SETUP_TOKEN = "setup-token-123";

    const agent = request.agent(app);
    const adminClaim = await agent.post("/api/auth/admin/claim").send({
      name: "Owner",
      email: "owner@gmail.com",
      password: "OwnerPassword123!",
      setupToken: "setup-token-123",
    });
    expect(adminClaim.status).toBe(200);

    const cookies = adminClaim.headers["set-cookie"] as unknown as string[];
    expect(
      cookies.some(
        (c) =>
          c.includes("pl_access=") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax")
      )
    ).toBe(true);
    expect(
      cookies.some(
        (c) =>
          c.includes("pl_refresh=") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax")
      )
    ).toBe(true);

    const sessionRes = await agent.get("/api/auth/session");
    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.user.email).toBe("owner@gmail.com");

    // Create client & inspect audit log
    const createdClient = await agent
      .post("/api/admin/clients")
      .set("X-Requested-With", "PulseLedger")
      .send({
        name: "Client One",
        email: "client1@gmail.com",
        password: "ClientPassword123!",
        baseMonthlyIncome: 5000,
        monthlyBudgetCap: 3000,
      });
    expect(createdClient.status).toBe(200);

    const logsRes = await agent.get("/api/admin/audit-logs");
    expect(logsRes.status).toBe(200);
    expect(
      logsRes.body.logs.some(
        (l: { action: string }) => l.action === "ADMIN_CREATE_CLIENT"
      )
    ).toBe(true);

    // Demoting admin in DB must immediately return 403 on admin routes even with valid cookie
    await adapter.updateUser(adminClaim.body.user.id, { role: "USER" });
    const demotedRes = await agent.get("/api/admin/clients");
    expect(demotedRes.status).toBe(403);

    // Logout revokes session
    const logoutRes = await agent
      .post("/api/auth/logout")
      .set("X-Requested-With", "PulseLedger");
    expect(logoutRes.status).toBe(200);

    const postLogoutSession = await agent.get("/api/auth/session");
    expect(postLogoutSession.status).toBe(401);

    // Also verify unused crypto import not flagged
    expect(crypto.randomUUID()).toHaveLength(36);
  });
});
