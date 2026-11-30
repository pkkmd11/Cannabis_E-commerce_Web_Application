import type { ErrorRequestHandler, RequestHandler } from "express";
import { MulterError } from "multer";

export const requestLog: RequestHandler = (req, res, next) => {
  const started = Date.now();
  res.on("finish", () => {
    if (req.path.startsWith("/api")) {
      // Route patterns avoid logging user-controlled path/query/body content.
      console.log(JSON.stringify({
        method: req.method, route: req.route?.path || "/api",
        status: res.statusCode, durationMs: Date.now() - started,
      }));
    }
  });
  next();
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) { res.end(); return; }
  const uploadError = error instanceof MulterError;
  const status = uploadError ? 400 : [400, 413, 415].includes(error?.status) ? error.status : 500;
  if (status === 500) console.error("HTTP request failed");
  res.status(status).json({
    message: uploadError ? "Upload exceeds the allowed media type, count or size limits"
      : status === 413 ? "Request is too large"
      : status === 400 ? "Invalid request"
      : status === 415 ? "Only JPEG, PNG, GIF, WebP, MOV, MP4 and WebM files are supported"
      : "Internal server error",
    code: uploadError ? "INVALID_UPLOAD" : status === 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST",
  });
};
