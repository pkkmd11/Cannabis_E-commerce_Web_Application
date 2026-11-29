import type { Express } from "express";

export type DatabaseReadinessCheck = () => Promise<unknown>;

export function registerReadinessRoute(
  app: Express,
  checkDatabase: DatabaseReadinessCheck,
): void {
  app.get("/health/ready", async (_req, res) => {
    try {
      await checkDatabase();
      res.status(200).json({ status: "ready" });
    } catch {
      res.status(503).json({ status: "not_ready" });
    }
  });
}
