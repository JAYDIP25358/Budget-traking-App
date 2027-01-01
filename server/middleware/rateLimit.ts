import { type Response } from "express";
import { type StorageAdapter } from "../storage/types.ts";

export async function enforceRateLimit(
  storage: StorageAdapter,
  checks: Array<{
    key: string;
    maxAttempts: number;
    windowMs: number;
    lockoutMs?: number;
  }>,
  res: Response
): Promise<boolean> {
  for (const c of checks) {
    const result = await storage.consumeRateLimit(
      c.key,
      c.maxAttempts,
      c.windowMs,
      c.lockoutMs
    );
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      res.status(429).json({
        error: `Too many requests. Please wait ${result.retryAfterSeconds}s before trying again.`,
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return false;
    }
  }
  return true;
}
