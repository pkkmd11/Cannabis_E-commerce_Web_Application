import type { SessionOptions } from "express-session";

export const SESSION_COOKIE_NAME = "deedo_admin_session";
export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_ATTEMPT_LIMIT = 5;
export const SESSION_TABLE_NAME = "user_sessions";

export interface SecurityConfig {
  production: boolean;
  secret: string;
  allowedOrigins: string[];
}

export function readSecurityConfig(environment: NodeJS.ProcessEnv = process.env): SecurityConfig {
  const secret = environment.SESSION_SECRET;
  if (!secret?.trim() || /^(change[-_ ]?me(?:[-_ ].*)?|placeholder(?:[-_ ].*)?|your[-_ ].*secret.*|secret|undefined|null)$/i.test(secret.trim())) {
    throw new Error("A non-placeholder SESSION_SECRET is required");
  }
  const allowedOrigins = (environment.ALLOWED_ORIGINS || "").split(",")
    .map(value => value.trim()).filter(Boolean).map(value => {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.origin !== value) {
        throw new Error("ALLOWED_ORIGINS must contain comma-separated HTTP(S) origins");
      }
      return url.origin;
    });
  return { production: environment.NODE_ENV === "production", secret, allowedOrigins };
}

export function sessionCookie(config: Pick<SecurityConfig, "production">) {
  return { httpOnly: true, secure: config.production, sameSite: "lax" as const, path: "/", maxAge: SESSION_DURATION_MS };
}

export function sessionOptions(config: SecurityConfig): Omit<SessionOptions, "store"> {
  return {
    name: SESSION_COOKIE_NAME,
    secret: config.secret,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: sessionCookie(config),
  };
}
