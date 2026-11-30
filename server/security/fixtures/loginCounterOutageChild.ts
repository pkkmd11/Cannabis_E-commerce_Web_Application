// Run only by loginAttemptStore.test.ts with a disposable PostgreSQL socket.
// A strict child process proves there are no detached cancellation rejections.
import assert from "node:assert/strict";
import { createLoginCounterPool, boundedCounterQuery } from "../loginCounterDatabase";
import { PostgresLoginAttemptStore } from "../loginAttemptStore";
import { harness } from "../testHarness";
import request from "supertest";

async function main() {
  const pool = createLoginCounterPool({
  host: process.argv[2], port: 5432, database: "postgres", user: "fixture", password: "",
  max: 1, application_name: "counter-outage-child",
  // Parent makes new connections fail while this active query is blocked.
  query_timeout: 1000, statement_timeout: 10_000, lock_timeout: 10_000,
  });
  try {
  await pool.query("SELECT 1");
  const h = await harness({ loginAttemptStore: new PostgresLoginAttemptStore(boundedCounterQuery(pool)) });
  const response = await h.login();
  assert.equal(response.status, 503);
  assert.equal(response.body.code, "LOGIN_UNAVAILABLE");
  assert.equal(response.headers["set-cookie"], undefined);
  assert.deepEqual(h.calls, []);
  assert.equal((await h.agent.get("/api/admin/session")).status, 401);
  assert.equal((await request(h.app).get("/api/products")).status, 200);
  await new Promise(resolve => setTimeout(resolve, 250));
  console.log("CHILD_SURVIVED_503");
  } finally {
    await pool.end();
  }
}

void main().catch(() => { process.exitCode = 1; });
