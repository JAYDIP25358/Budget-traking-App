import crypto from "crypto";
import { type NextFunction, type Request, type Response } from "express";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_MS,
  REFRESH_COOKIE,
  REFRESH_TTL_MS,
  SESSION_SIGNING_KEY,
  isProductionEnv,
  sha256Hex,
  timingSafeEqualStr,
} from "../config.ts";
import { generateDueRecurringTransactions } from "../services/recurring.ts";
import {
  getStorage,
  toPublicSettings,
  toPublicTransaction,
  toPublicUser,
} from "../storage/index.ts";
import {
  DuplicateIdError,
  type StorageAdapter,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type StoredUserRecord,
} from "../storage/types.ts";
import { type UserRole } from "../../shared/types.ts";

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  sessionId?: string;
  exp: number;
}

export interface RequestWithContext extends Request {
  auth?: AuthTokenPayload;
  requestId?: string;
}

export function signToken(payload: AuthTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", SESSION_SIGNING_KEY)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string): AuthTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SIGNING_KEY)
    .update(body)
    .digest("base64url");

  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as AuthTokenPayload;
    if (!parsed.userId || !parsed.role || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isSecureCookieRequest(req: Request): boolean {
  const proto = req.headers["x-forwarded-proto"];
  const forwardedHttps =
    typeof proto === "string" && proto.split(",")[0].trim() === "https";
  return Boolean(req.secure || forwardedHttps || isProductionEnv());
}

export function setAuthCookies(
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken: string
): void {
  const secure = isSecureCookieRequest(req);
  res.cookie(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_MS,
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api",
    maxAge: REFRESH_TTL_MS,
  });
}

export function clearAuthCookies(req: Request, res: Response): void {
  const secure = isSecureCookieRequest(req);
  res.clearCookie(ACCESS_COOKIE, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
  });
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api",
  });
}

export async function materializeDueRecurring(
  storage: StorageAdapter,
  userId: string
): Promise<{
  settingsRec: StoredSettingsRecord;
  txRecs: StoredTransactionRecord[];
  generated: StoredTransactionRecord[];
}> {
  const [settingsRec, existing, skippedKeys] = await Promise.all([
    storage.getSettings(userId),
    storage.getAllUserTransactions(userId),
    storage.listSkippedRecurringKeys(userId),
  ]);
  const due = generateDueRecurringTransactions(
    userId,
    existing,
    settingsRec.timezone,
    new Date(),
    new Set(skippedKeys)
  );
  if (due.length === 0) {
    return { settingsRec, txRecs: existing, generated: [] };
  }
  const inserted: StoredTransactionRecord[] = [];
  for (const item of due) {
    try {
      inserted.push(await storage.createTransaction(userId, item));
    } catch (err) {
      if (!(err instanceof DuplicateIdError)) throw err;
    }
  }
  const updatedList =
    inserted.length > 0
      ? await storage.getAllUserTransactions(userId)
      : existing;
  return { settingsRec, txRecs: updatedList, generated: inserted };
}

export async function issueAuthSession(
  storage: StorageAdapter,
  user: StoredUserRecord,
  req: Request,
  res: Response
) {
  const sessionId = crypto.randomUUID();
  const refreshToken = crypto.randomBytes(32).toString("base64url");
  const nowIso = new Date().toISOString();
  const refreshExpIso = new Date(Date.now() + REFRESH_TTL_MS).toISOString();

  await storage.createSession({
    id: sessionId,
    userId: user.id,
    refreshTokenHash: sha256Hex(refreshToken),
    expiresAt: refreshExpIso,
    createdAt: nowIso,
  });

  const accessToken = signToken({
    userId: user.id,
    role: user.role,
    sessionId,
    exp: Date.now() + ACCESS_TTL_MS,
  });

  setAuthCookies(req, res, accessToken, refreshToken);

  const { settingsRec, txRecs } = await materializeDueRecurring(
    storage,
    user.id
  );

  return {
    token: accessToken,
    user: toPublicUser(user),
    settings: toPublicSettings(settingsRec),
    transactions: txRecs.map(toPublicTransaction),
  };
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers["x-requested-with"] === "PulseLedger") return true;
  if (req.headers.authorization?.startsWith("Bearer ")) return true;
  const host = req.headers.host;
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  if (referer && host) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAuth(
  req: RequestWithContext,
  res: Response,
  next: NextFunction
) {
  const storage = await getStorage();
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
  const cookieAccessToken =
    typeof req.cookies?.[ACCESS_COOKIE] === "string"
      ? req.cookies[ACCESS_COOKIE]
      : null;
  const rawAccessToken = bearerToken || cookieAccessToken;

  const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  if (!bearerToken && isMutating && !isSameOriginOrCustomHeader(req)) {
    return res.status(403).json({ error: "CSRF check failed." });
  }

  if (rawAccessToken) {
    const payload = verifyToken(rawAccessToken);
    if (payload) {
      if (payload.sessionId) {
        const session = await storage.getSessionById(payload.sessionId);
        if (!session || session.revokedAt) {
          clearAuthCookies(req, res);
          return res.status(401).json({ error: "Session revoked or expired." });
        }
      }
      req.auth = payload;
      return next();
    }
  }

  const rawRefresh =
    typeof req.cookies?.[REFRESH_COOKIE] === "string"
      ? req.cookies[REFRESH_COOKIE]
      : null;
  if (rawRefresh) {
    const refreshHash = sha256Hex(rawRefresh);
    const session = await storage.getSessionByRefreshHash(refreshHash);
    if (
      session &&
      !session.revokedAt &&
      Date.parse(session.expiresAt) > Date.now()
    ) {
      const user = await storage.getUserById(session.userId);
      if (user) {
        const nextRefresh = crypto.randomBytes(32).toString("base64url");
        const nextExpIso = new Date(Date.now() + REFRESH_TTL_MS).toISOString();
        const rotated = await storage.rotateSession(
          session.id,
          sha256Hex(nextRefresh),
          nextExpIso
        );
        if (rotated) {
          const nextAccess = signToken({
            userId: user.id,
            role: user.role,
            sessionId: session.id,
            exp: Date.now() + ACCESS_TTL_MS,
          });
          setAuthCookies(req, res, nextAccess, nextRefresh);
          req.auth = {
            userId: user.id,
            role: user.role,
            sessionId: session.id,
            exp: Date.now() + ACCESS_TTL_MS,
          };
          return next();
        }
      }
    }
    clearAuthCookies(req, res);
  }

  return res.status(401).json({ error: "Session expired or invalid." });
}

export async function requireAdmin(
  req: RequestWithContext,
  res: Response,
  next: NextFunction
) {
  return requireAuth(req, res, async () => {
    const storage = await getStorage();
    const dbUser = await storage.getUserById(req.auth!.userId);
    if (!dbUser || dbUser.role !== "ADMIN") {
      return res.status(403).json({ error: "Admin access required." });
    }
    return next();
  });
}
