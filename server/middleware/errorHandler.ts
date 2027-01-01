import crypto from "crypto";
import { type NextFunction, type Response } from "express";
import { DuplicateIdError } from "../storage/types.ts";
import { type RequestWithContext } from "./auth.ts";

export function requestContextMiddleware(
  req: RequestWithContext,
  res: Response,
  next: NextFunction
): void {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && incoming.trim()
      ? incoming.trim().slice(0, 64)
      : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

export function errorHandlerMiddleware(
  err: unknown,
  req: RequestWithContext,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof DuplicateIdError) {
    if (!res.headersSent) {
      res.status(409).json({ error: err.message });
    }
    return;
  }
  const reqId = req.requestId || "unknown";
  console.error(
    `[${reqId}] Unhandled error in ${req.method} ${req.path}:`,
    err
  );
  if (!res.headersSent) {
    res.status(500).json({
      error: "Internal server error.",
      requestId: reqId,
    });
  }
}
