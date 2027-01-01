import "dotenv/config";
import cookieParser from "cookie-parser";
import express, { type NextFunction, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { PORT } from "./server/config.ts";
import { type RequestWithContext } from "./server/middleware/auth.ts";
import {
  errorHandlerMiddleware,
  requestContextMiddleware,
} from "./server/middleware/errorHandler.ts";
import { securityHeadersMiddleware } from "./server/middleware/securityHeaders.ts";
import { registerAdminRoutes } from "./server/routes/admin.ts";
import {
  getGeminiClient,
  registerAiRoutes,
  setGeminiClientForTests,
} from "./server/routes/ai.ts";
import { registerAuthRoutes } from "./server/routes/auth.ts";
import { registerTransactionRoutes } from "./server/routes/transactions.ts";
import { getStorage } from "./server/storage/index.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export { setGeminiClientForTests };

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(securityHeadersMiddleware());
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(requestContextMiddleware);

  // Wrap async route handlers cleanly so unhandled exceptions reach the opaque 500 error handler
  for (const method of ["get", "post", "put", "patch", "delete"] as const) {
    const appRecord = app as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    const original = appRecord[method].bind(app);
    appRecord[method] = (pathArg: unknown, ...handlers: unknown[]) => {
      if (handlers.length === 0) return original(pathArg);
      return original(
        pathArg,
        ...handlers.map((h) => {
          if (typeof h !== "function") return h;
          const fn = h as (
            req: RequestWithContext,
            res: Response,
            next: NextFunction
          ) => unknown;
          return (req: RequestWithContext, res: Response, next: NextFunction) =>
            Promise.resolve(fn(req, res, next)).catch(next);
        })
      );
    };
  }

  app.get("/api/health", async (_req, res) => {
    let storageReady = false;
    try {
      await getStorage();
      storageReady = true;
    } catch (err) {
      console.error("[PulseLedger] Health check storage error:", err);
    }
    res.json({
      ok: true,
      aiConfigured: Boolean(getGeminiClient()),
      storageReady,
    });
  });

  registerAuthRoutes(app);
  registerTransactionRoutes(app);
  registerAdminRoutes(app);
  registerAiRoutes(app);

  app.use(errorHandlerMiddleware);

  return app;
}

const app = createApp();

async function startLocalServer() {
  if (!getGeminiClient()) {
    console.warn(
      "[PulseLedger] GEMINI_API_KEY is missing or placeholder. AI endpoints will return 503 and clients will use offline parsing."
    );
  }

  const distDir = path.resolve(__dirname, "dist");
  const hasBuiltDist = fs.existsSync(path.join(distDir, "index.html"));
  const serveProductionAssets =
    process.env.NODE_ENV === "production" ||
    (process.env.NODE_ENV !== "development" && hasBuiltDist);

  if (!serveProductionAssets) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`PulseLedger server running on http://0.0.0.0:${PORT}`);
  });

  getStorage().catch((err) => {
    console.error("[PulseLedger] Initial storage connection failed:", err);
  });
}

if (
  !process.env.VERCEL &&
  process.env.NODE_ENV !== "test" &&
  !process.env.VITEST
) {
  startLocalServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

export default app;
