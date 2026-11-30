import express from "express";
import session, { type Store } from "express-session";
import helmet from "helmet";
import type { SecurityConfig } from "./security/config";
import { sessionOptions } from "./security/config";
import { originGuard } from "./security/originGuard";
import { requestLog } from "./security/http";

export function createApp(config: SecurityConfig, store: Store) {
  const app = express();
  // Replit terminates HTTPS at its reverse proxy. Trust only the immediate hop.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet({
    // External analytics, arbitrary R2 image domains and Vite/HMR require a
    // separately verified CSP. Keep other Helmet protections enabled.
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: config.production ? undefined : false,
  }));
  app.use(requestLog);
  app.use(session({ ...sessionOptions(config), store }));
  app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  app.use("/api", originGuard(config.allowedOrigins));
  // Parse JSON on individual routes AFTER requireAdmin (or after login limiting).
  return app;
}
