import type { RequestHandler } from "express";

export function originGuard(allowedOrigins: string[]): RequestHandler {
  return (req, res, next) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
    const origin = req.get("origin");
    const fetchSite = req.get("sec-fetch-site");
    // Non-browser tools may omit Origin. Browsers identifying as cross-site may not.
    if (!origin && fetchSite !== "cross-site") return next();
    let valid = false;
    if (origin && origin !== "null") {
      try {
        const parsed = new URL(origin);
        const currentOrigin = `${req.protocol}://${req.get("host")}`;
        valid = parsed.origin === origin &&
          (origin === currentOrigin || allowedOrigins.includes(origin));
      } catch { /* Reject malformed origins without reflecting them. */ }
    }
    if (!valid) {
      res.status(403).json({ message: "Request origin is not allowed", code: "ORIGIN_REJECTED" });
      return;
    }
    next();
  };
}
