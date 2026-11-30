import { createHash } from "node:crypto";
import { LOGIN_ATTEMPT_LIMIT, LOGIN_WINDOW_MS } from "./config";

export type LoginReservation = { allowed: boolean; remaining: number; resetTime: Date; release: () => Promise<void> };
export interface LoginAttemptStore {
  reserve(key: string): Promise<LoginReservation>;
}
export type CounterQuery = (statement: string, parameters?: (string | number)[]) => Promise<{
  hits: number; expires_at: Date;
}[]>;

export const LOGIN_COUNTER_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS "login_attempts" (
    "key" text PRIMARY KEY,
    "hits" integer NOT NULL CHECK ("hits" >= 0),
    "expires_at" timestamptz(3) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "login_attempts_expiry_idx" ON "login_attempts" ("expires_at")`,
] as const;

export async function provisionLoginCounterSchema(query: CounterQuery) {
  for (const statement of LOGIN_COUNTER_SCHEMA) await query(statement);
  await query(`SELECT "hits", "expires_at" FROM "login_attempts" LIMIT 0`);
}

// Both time and admission are decided by PostgreSQL, not a worker's clock.
// Conflict updates lock the row: parallel workers cannot admit a sixth attempt.
export class PostgresLoginAttemptStore implements LoginAttemptStore {
  constructor(private readonly query: CounterQuery) {}

  async reserve(ip: string): Promise<LoginReservation> {
    // Persist neither raw IP addresses nor credentials.
    const key = createHash("sha256").update(`admin-login:${ip}`).digest("hex");
    const rows = await this.query(`
      INSERT INTO "login_attempts" ("key", "hits", "expires_at")
      VALUES ($1, 1, statement_timestamp() + $2 * interval '1 millisecond')
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "login_attempts"."expires_at" <= statement_timestamp()
                      THEN 1 ELSE "login_attempts"."hits" + 1 END,
        "expires_at" = CASE WHEN "login_attempts"."expires_at" <= statement_timestamp()
                      THEN EXCLUDED."expires_at" ELSE "login_attempts"."expires_at" END
      WHERE "login_attempts"."expires_at" <= statement_timestamp()
         OR "login_attempts"."hits" < $3
      RETURNING "hits", "expires_at"`, [key, LOGIN_WINDOW_MS, LOGIN_ATTEMPT_LIMIT]);
    const allowed = rows.length === 1;
    const row = rows[0] ?? (await this.query(
      `SELECT "hits", "expires_at" FROM "login_attempts" WHERE "key" = $1`, [key],
    ))[0];
    // Cleanup can race the denied lookup at expiry. Never admit without a reservation.
    const resetTime = row?.expires_at ?? new Date(Date.now() + LOGIN_WINDOW_MS);
    let released = false;
    return {
      allowed, remaining: allowed ? Math.max(0, LOGIN_ATTEMPT_LIMIT - row.hits) : 0, resetTime,
      release: async () => {
        if (!allowed || released) return;
        // A late success must never decrement a replacement window.
        await this.query(`UPDATE "login_attempts" SET "hits" = GREATEST(0, "hits" - 1)
          WHERE "key" = $1 AND "expires_at" = $2::timestamptz`,
        [key, resetTime.toISOString()]);
        released = true;
      },
    };
  }
}
