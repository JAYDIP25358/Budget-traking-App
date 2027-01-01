import crypto from "crypto";
import { type Request } from "express";

export const PORT = Number(process.env.PORT) || 3000;
export const MODEL_NAME =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
export const DAILY_AI_QUOTA = Math.max(
  1,
  Number(process.env.DAILY_AI_QUOTA) || 100
);

export const ACCESS_COOKIE = "pl_access";
export const REFRESH_COOKIE = "pl_refresh";
export const ACCESS_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
}

export const SESSION_SIGNING_KEY = (() => {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (isProductionEnv()) {
    console.error(
      "SESSION_SECRET is not set - logins will not work reliably across instances."
    );
  }
  return crypto.randomBytes(32).toString("hex");
})();

export function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}
