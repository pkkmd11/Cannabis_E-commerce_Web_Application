// Idempotent, additive provisioning only. Never alters application tables.
export const SESSION_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "user_sessions" (
    "sid" varchar PRIMARY KEY,
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "user_sessions_expire_idx" ON "user_sessions" ("expire")`,
] as const;

export async function provisionSessionSchema(execute: (statement: string) => Promise<void>) {
  for (const statement of SESSION_SCHEMA_STATEMENTS) await execute(statement);
}
