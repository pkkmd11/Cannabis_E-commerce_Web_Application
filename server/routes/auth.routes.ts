import type { Express, Request } from "express";
import type { IStorage } from "../storage";
import { z } from "zod";
import type { SecurityConfig } from "../security/config";
import { SESSION_COOKIE_NAME, sessionCookie } from "../security/config";
import { requireAdmin } from "../middleware/requireAdmin";
import { parseJson } from "../security/parsers";
import { createLoginLimiter, createAdminActionLimiter, loginCounterUnavailable } from "../security/rateLimits";
import type { LoginAttemptStore } from "../security/loginAttemptStore";
import { verifyPassword, hashNewPassword } from "../security/passwords";
import { passwordPolicyError, ADMIN_PASSWORD_MAX_LENGTH } from "../../shared/adminSecurity";

const loginSchema = z.object({ username: z.string().min(1).max(256), password: z.string().min(1).max(4096) });
const updateSchema = z.object({
  currentPassword: z.string().min(1).max(4096),
  newUsername: z.string().trim().min(3).max(256).optional(),
  newPassword: z.string().max(ADMIN_PASSWORD_MAX_LENGTH).optional(),
}).refine(data => data.newUsername !== undefined || data.newPassword !== undefined, "No changes supplied");

function save(req: Request) {
  return new Promise<void>((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
}
function regenerate(req: Request) {
  return new Promise<void>((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
}

export function registerAuthRoutes(app: Express, storage: IStorage, config: SecurityConfig, loginAttemptStore: LoginAttemptStore) {
  app.post("/api/admin/login", createLoginLimiter(loginAttemptStore), parseJson, async (req, res, next) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Username and password are required", code: "INVALID_REQUEST" });
      return;
    }
    try {
      const admin = await storage.getUserByUsername(parsed.data.username);
      if (!admin || !await verifyPassword(parsed.data.password, admin.password)) {
        res.status(401).json({ authenticated: false, message: "Invalid username or password", code: "INVALID_CREDENTIALS" });
        return;
      }
      await regenerate(req);
      req.session.admin = { id: admin.id, username: admin.username };
      req.session.authenticatedAt = Date.now();
      await save(req);
      try {
        await res.locals.releaseLoginAttempt();
      } catch {
        // Do not issue an authenticated cookie when the shared counter cannot settle.
        await new Promise<void>(resolve => req.session.destroy(() => resolve()));
        loginCounterUnavailable(req, res, next);
        return;
      }
      res.json({ authenticated: true, admin: req.session.admin });
    } catch {
      req.session?.destroy(() => undefined);
      res.status(500).json({ message: "Unable to sign in. Please try again.", code: "AUTH_ERROR" });
    }
  });

  app.get("/api/admin/session", requireAdmin, (req, res) => {
    res.json({ authenticated: true, admin: req.session.admin });
  });

  app.post("/api/admin/logout", (req, res) => {
    req.session.destroy(error => {
      if (error) {
        res.status(500).json({ message: "Unable to log out. Please try again.", code: "AUTH_ERROR" });
        return;
      }
      const { maxAge: _maxAge, ...attributes } = sessionCookie(config);
      res.clearCookie(SESSION_COOKIE_NAME, attributes);
      res.json({ authenticated: false, message: "Logged out successfully" });
    });
  });

  app.post("/api/admin/update-credentials", requireAdmin, createAdminActionLimiter(10), parseJson, async (req, res) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid credential fields", code: "INVALID_REQUEST" });
      return;
    }
    try {
      const identity = req.session.admin!;
      const admin = await storage.getUser(identity.id);
      if (!admin || !await verifyPassword(parsed.data.currentPassword, admin.password)) {
        res.status(401).json({ message: "Current password is incorrect", code: "INVALID_CREDENTIALS" });
        return;
      }
      const username = parsed.data.newUsername ?? admin.username;
      if (parsed.data.newPassword !== undefined) {
        const message = passwordPolicyError(parsed.data.newPassword, username);
        if (message) { res.status(400).json({ message, code: "INVALID_PASSWORD" }); return; }
      }
      if (parsed.data.newUsername !== undefined) {
        const existing = await storage.getUserByUsername(username);
        if (existing && existing.id !== admin.id) {
          res.status(400).json({ message: "Username is unavailable", code: "INVALID_USERNAME" });
          return;
        }
      }
      const change: { username?: string; password?: string } = {};
      if (parsed.data.newUsername !== undefined) change.username = username;
      if (parsed.data.newPassword !== undefined) change.password = await hashNewPassword(parsed.data.newPassword);
      const updated = await storage.updateUser(admin.id, change);
      if (!updated) throw new Error("Credential update failed");
      const started = req.session.authenticatedAt;
      if (change.password !== undefined) await regenerate(req);
      req.session.admin = { id: updated.id, username: updated.username };
      req.session.authenticatedAt = change.password !== undefined ? Date.now() : started;
      await save(req);
      res.json({ authenticated: true, admin: req.session.admin, message: "Credentials updated successfully" });
    } catch {
      req.session?.destroy(() => undefined);
      res.status(500).json({ message: "Unable to update credentials. Please sign in again.", code: "AUTH_ERROR" });
    }
  });
}
