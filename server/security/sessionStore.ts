import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { resolveDatabaseUrl } from "../config";
import { SESSION_DURATION_MS, SESSION_TABLE_NAME } from "./config";

// connect-pg-simple owns one bounded, reused pg.Pool, not a connection per request.
export async function createPostgresSessionStore() {
  const PgStore = connectPgSimple(session);
  const store = new PgStore({
    conObject: {
      connectionString: resolveDatabaseUrl(),
      max: 3,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
    },
    tableName: SESSION_TABLE_NAME,
    // Provisioned idempotently before constructing the store (sessionSchema.ts).
    createTableIfMissing: false,
    ttl: SESSION_DURATION_MS / 1000,
    disableTouch: true,
    pruneSessionInterval: 15 * 60,
    errorLog: () => console.error("Session store operation failed"),
  });
  // Fail startup before accepting logins if table creation/read permission fails.
  try {
    await new Promise<void>((resolve, reject) => {
      store.get("startup-readiness-probe", error => error ? reject(new Error("Session store unavailable")) : resolve());
    });
  } catch {
    store.close();
    throw new Error("Session store unavailable; verify PostgreSQL connectivity and session-table permissions");
  }
  return store;
}
