import pg, { type PoolConfig } from "pg";
import { resolveDatabaseUrl } from "../config";
import { PostgresLoginAttemptStore, provisionLoginCounterSchema, type CounterQuery } from "./loginAttemptStore";

// Use pg's supported timeouts rather than postgres.js Query.cancel(): that
// version discards the cancellation connection's promise, risking a crash.
// pg supports lock_timeout at runtime; the installed @types/pg omits it.
type CounterPoolConfig = PoolConfig & { lock_timeout?: number };
export function createLoginCounterPool(config: CounterPoolConfig) {
  const options: CounterPoolConfig = {
    max: 2, connectionTimeoutMillis: 2000, idleTimeoutMillis: 20_000,
    query_timeout: 2500, statement_timeout: 2000, lock_timeout: 1500,
    ...config,
  };
  const pool = new pg.Pool(options);
  // Idle socket errors must also be observed, without logging driver details.
  pool.on("error", () => console.error("Login counter connection failed"));
  return pool;
}

// Pool acquisition times out separately from active-query execution. On query
// errors (including read timeouts), pg.Pool removes the client and destroys its
// existing socket. No separate cancellation connection or detached promise.
export function boundedCounterQuery(pool: pg.Pool): CounterQuery {
  return async (statement, parameters = []) => {
    try {
      return (await pool.query(statement, parameters)).rows;
    } catch {
      // Never propagate driver details, addresses, query parameters or connection strings.
      throw new Error("Login counter unavailable");
    }
  };
}

export async function createPostgresLoginCounter() {
  const pool = createLoginCounterPool({ connectionString: resolveDatabaseUrl() });
  const query = boundedCounterQuery(pool);
  try {
    await provisionLoginCounterSchema(query);
  } catch {
    await pool.end();
    throw new Error("Login counter setup failed");
  }
  // Indexed cleanup in bounded batches; never deletes unexpired reservations.
  // Each worker may prune safely. No per-IP timers or in-memory fallback.
  const timer = setInterval(() => {
    void query(`DELETE FROM "login_attempts" WHERE "key" IN (
      SELECT "key" FROM "login_attempts" WHERE "expires_at" <= statement_timestamp()
      ORDER BY "expires_at" LIMIT 1000
    ) AND "expires_at" <= statement_timestamp()`).catch(() => {
      console.error("Login counter cleanup failed");
    });
  }, 60_000);
  timer.unref();
  return new PostgresLoginAttemptStore(query);
}
