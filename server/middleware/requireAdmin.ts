import type { RequestHandler } from "express";
import { SESSION_DURATION_MS } from "../security/config";

export const requireAdmin: RequestHandler = (req, res, next) => {
  const admin = req.session?.admin;
  const started = req.session?.authenticatedAt;
  if (!admin?.id || !admin.username || typeof started !== "number" ||
      Date.now() - started >= SESSION_DURATION_MS || started > Date.now()) {
    res.status(401).json({ authenticated: false, message: "Authentication required", code: "AUTH_REQUIRED" });
    return;
  }
  next();
};
