import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, setGeminiClientForTests } from "../server.js";
import * as emailService from "../server/services/email.js";
import {
  resetStorageForTests,
  setStorageForTests,
} from "../server/storage/index.js";
import { SqliteAdapter } from "../server/storage/sqliteAdapter.js";

describe("Phase 6 API Integration Tests", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    setGeminiClientForTests(undefined);
    await resetStorageForTests();
  });

  async function initApp() {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);
    const app = createApp();
    return { adapter, app };
  }

  it("supports register, login, cookie-based session restore, and rejects invalid credentials", async () => {
    const { app } = await initApp();
    const agent = request.agent(app);

    const reg = await agent.post("/api/auth/register").send({
      name: "Integration User",
      email: "intuser@gmail.com",
      password: "Password123!",
    });
    expect(reg.status).toBe(200);
    expect(reg.body.user.email).toBe("intuser@gmail.com");

    const sessionRes = await agent.get("/api/auth/session");
    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.user.email).toBe("intuser@gmail.com");

    const logoutRes = await agent
      .post("/api/auth/logout")
      .set("X-Requested-With", "PulseLedger");
    expect(logoutRes.status).toBe(200);

    const postLogout = await agent.get("/api/auth/session");
    expect(postLogout.status).toBe(401);

    const badLogin = await agent.post("/api/auth/login").send({
      email: "intuser@gmail.com",
      password: "WrongPassword123!",
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await agent.post("/api/auth/login").send({
      email: "intuser@gmail.com",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.name).toBe("Integration User");

    const nonGmailReg = await agent.post("/api/auth/register").send({
      name: "Non Gmail",
      email: "intuser@yahoo.com",
      password: "Password123!",
    });
    expect(nonGmailReg.status).toBe(400);
    expect(nonGmailReg.body.error).toContain("@gmail.com");

    const nonGmailLogin = await agent.post("/api/auth/login").send({
      email: "intuser@outlook.com",
      password: "Password123!",
    });
    expect(nonGmailLogin.status).toBe(400);
    expect(nonGmailLogin.body.error).toContain("@gmail.com");
  });

  it("handles full per-transaction CRUD and enforces authentication", async () => {
    const { app } = await initApp();

    const unauth = await request(app).get("/api/transactions");
    expect(unauth.status).toBe(401);

    const reg = await request(app).post("/api/auth/register").send({
      name: "CRUD User",
      email: "crud@gmail.com",
      password: "Password123!",
    });
    const token = reg.body.token as string;

    const createRes = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Metro Card",
        amount: 450,
        type: "EXPENSE",
        category: "Travel",
        isRecurring: false,
      });
    expect(createRes.status).toBe(201);
    const txId = createRes.body.transaction.id as string;

    const listRes = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].title).toBe("Metro Card");

    const patchRes = await request(app)
      .patch(`/api/transactions/${txId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Airport Express", amount: 600 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.transaction.title).toBe("Airport Express");
    expect(patchRes.body.transaction.amount).toBe(600);

    const deleteRes = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);

    const afterDelete = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${token}`);
    expect(afterDelete.body.total).toBe(0);
  });

  it("blocks normal users from all admin routes with 403", async () => {
    const { app } = await initApp();
    const reg = await request(app).post("/api/auth/register").send({
      name: "Regular Client",
      email: "client@gmail.com",
      password: "Password123!",
    });
    const token = reg.body.token as string;

    const r1 = await request(app)
      .get("/api/admin/clients")
      .set("Authorization", `Bearer ${token}`);
    expect(r1.status).toBe(403);

    const r2 = await request(app)
      .post("/api/admin/clients")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Unauthorized Create",
        email: "unauth@gmail.com",
        password: "Password123!",
      });
    expect(r2.status).toBe(403);

    const r3 = await request(app)
      .get("/api/admin/audit-logs")
      .set("Authorization", `Bearer ${token}`);
    expect(r3.status).toBe(403);
  });

  it("completes password reset flow and rate-limits repeated attempts with 429", async () => {
    const { app } = await initApp();

    let resetToken = "";
    vi.spyOn(emailService, "sendPasswordResetEmail").mockImplementation(
      async ({ resetUrl }) => {
        resetToken = new URL(resetUrl).searchParams.get("resetToken") || "";
        return { delivered: true };
      }
    );

    await request(app).post("/api/auth/register").send({
      name: "Reset Tester",
      email: "reset6@gmail.com",
      password: "OldPassword123!",
    });

    const reqReset = await request(app)
      .post("/api/auth/forgot-password/request")
      .send({ email: "reset6@gmail.com" });
    expect(reqReset.status).toBe(200);
    expect(resetToken).toBeTruthy();

    const completeReset = await request(app)
      .post("/api/auth/forgot-password/reset")
      .send({ token: resetToken, newPassword: "NewPassword123!" });
    expect(completeReset.status).toBe(200);

    for (let i = 0; i < 5; i++) {
      const failLogin = await request(app).post("/api/auth/login").send({
        email: "reset6@gmail.com",
        password: "WrongPassword!",
      });
      expect(failLogin.status).toBe(401);
    }

    const limited = await request(app).post("/api/auth/login").send({
      email: "reset6@gmail.com",
      password: "NewPassword123!",
    });
    expect(limited.status).toBe(429);
  });

  it("validates AI payloads and returns 503 when Gemini is not configured", async () => {
    const { app } = await initApp();
    const reg = await request(app).post("/api/auth/register").send({
      name: "AI Validation User",
      email: "aival@gmail.com",
      password: "Password123!",
    });
    const token = reg.body.token as string;

    const badVoice = await request(app)
      .post("/api/ai/voice-command")
      .set("Authorization", `Bearer ${token}`)
      .send({ transcript: "" });
    expect(badVoice.status).toBe(400);

    const badInsights = await request(app)
      .post("/api/ai/insights")
      .set("Authorization", `Bearer ${token}`)
      .send({ monthKey: "invalid-month" });
    expect(badInsights.status).toBe(400);

    setGeminiClientForTests(null);
    const noKeyVoice = await request(app)
      .post("/api/ai/voice-command")
      .set("Authorization", `Bearer ${token}`)
      .send({ transcript: "Spent 100 on coffee" });
    expect(noKeyVoice.status).toBe(503);
  });
});
