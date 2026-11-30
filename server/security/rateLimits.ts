import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { RequestHandler } from "express";
import { LOGIN_ATTEMPT_LIMIT, LOGIN_WINDOW_MS } from "./config";
import type { LoginAttemptStore } from "./loginAttemptStore";

export const loginCounterUnavailable: RequestHandler = (_req, res) => {
  console.error("Login counter unavailable");
  res.status(503).json({ message: "Sign in is temporarily unavailable. Please try again.", code: "LOGIN_UNAVAILABLE" });
};

export function createLoginLimiter(store: LoginAttemptStore): RequestHandler {
  return async (req, res, next) => {
    try {
      if (!req.ip) throw new Error("Client IP unavailable");
      // Match express-rate-limit's IPv6 /56 grouping to prevent address rotation bypasses.
      const reservation = await store.reserve(ipKeyGenerator(req.ip));
      const seconds = Math.max(1, Math.ceil((reservation.resetTime.getTime() - Date.now()) / 1000));
      res.set("RateLimit-Policy", `"admin-login"; q=${LOGIN_ATTEMPT_LIMIT}; w=${LOGIN_WINDOW_MS / 1000}`);
      res.set("RateLimit", `"admin-login"; r=${reservation.remaining}; t=${seconds}`);
      if (!reservation.allowed) {
        res.set("Retry-After", String(seconds));
        res.status(429).json({ message: "Too many login attempts. Please try again later.", code: "RATE_LIMITED" });
        return;
      }
      // Await release before the successful response, so failures cannot be swallowed
      // by an asynchronous response-finish listener.
      res.locals.releaseLoginAttempt = reservation.release;
      next();
    } catch {
      loginCounterUnavailable(req, res, next);
    }
  };
}

// Also used on costly authenticated actions; per-process limits are defense in depth.
export function createAdminActionLimiter(limit: number) {
  return rateLimit({
    windowMs: LOGIN_WINDOW_MS, limit,
    standardHeaders: "draft-8", legacyHeaders: false,
    message: { message: "Too many requests. Please try again later.", code: "RATE_LIMITED" },
  });
}
