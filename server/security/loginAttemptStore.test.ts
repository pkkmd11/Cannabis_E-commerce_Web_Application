import assert from "node:assert/strict";
import { test } from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import postgres from "postgres";
import request from "supertest";
import { PostgresLoginAttemptStore, provisionLoginCounterSchema, type CounterQuery } from "./loginAttemptStore";
import { boundedCounterQuery, createLoginCounterPool } from "./loginCounterDatabase";
import { harness } from "./testHarness";
import { LOGIN_WINDOW_MS } from "./config";

const exec = promisify(execFile);

// A disposable cluster with Unix sockets only. Never uses environment DB URLs,
// app database imports, existing credentials, or a network PostgreSQL provider.
test("shared login counters against isolated PostgreSQL", { timeout: 60_000 }, async t => {
  const directory = await mkdtemp(path.join(tmpdir(), "login-counter-"));
  const data = path.join(directory, "data");
  const log = path.join(directory, "postgres.log");
  let started = false;
  let clients: ReturnType<typeof postgres>[] = [];
  const pools: ReturnType<typeof createLoginCounterPool>[] = [];
  try {
    await exec("initdb", ["-D", data, "-A", "trust", "-U", "fixture", "--no-locale"]);
    await exec("pg_ctl", ["-D", data, "-l", log, "-o", `-k ${directory} -h '' -p 5432 -F`, "-w", "start"]);
    started = true;
    const connect = () => postgres({
      host: directory, port: 5432, database: "postgres", username: "fixture",
      password: "", prepare: false, max: 2, connect_timeout: 2,
    });
    const connectPool = (options = {}) => {
      const pool = createLoginCounterPool({
        host: directory, port: 5432, database: "postgres", user: "fixture",
        password: "", ...options,
      });
      pools.push(pool);
      return pool;
    };
    let first = connect();
    const second = connect();
    clients = [first, second];
    const query = (client: ReturnType<typeof postgres>): CounterQuery =>
      async (statement, parameters = []) => await client.unsafe(statement, parameters) as unknown as Awaited<ReturnType<CounterQuery>>;
    await provisionLoginCounterSchema(query(first));
    await provisionLoginCounterSchema(query(second)); // startup is idempotent
    let a = new PostgresLoginAttemptStore(query(first));
    const b = new PostgresLoginAttemptStore(query(second));
    const clear = async () => { await first`TRUNCATE "login_attempts"`; };

    await t.test("atomic increments admit exactly five of forty concurrent requests across two workers", async () => {
      const results = await Promise.all(Array.from({ length: 40 }, (_, n) => (n % 2 ? a : b).reserve("fixture-ip")));
      assert.equal(results.filter(r => r.allowed).length, 5);
      assert.equal(new Set(results.map(r => r.resetTime.getTime())).size, 1);
      const [row] = await first`SELECT * FROM "login_attempts"`;
      assert.equal(row.hits, 5); // blocked attempts do not extend or consume the window
      assert.match(row.key, /^[a-f0-9]{64}$/);
      assert.ok(Math.abs(row.expires_at.getTime() - Date.now() - LOGIN_WINDOW_MS) < 5000);
    });

    await t.test("separate IPs have independent budgets", async () => {
      assert.equal((await b.reserve("different-ip")).allowed, true);
      assert.equal((await a.reserve("fixture-ip")).allowed, false);
    });

    await t.test("a new connection after a worker restart retains the shared allowance", async () => {
      await first.end();
      first = connect();
      clients[0] = first;
      a = new PostgresLoginAttemptStore(query(first));
      assert.equal((await a.reserve("fixture-ip")).allowed, false);
    });

    await t.test("expiry resets the window without relying on cleanup or worker clocks", async () => {
      await first`UPDATE "login_attempts" SET "expires_at" = statement_timestamp() - interval '1 second'`;
      assert.equal((await b.reserve("fixture-ip")).allowed, true);
      const rows = await first`SELECT * FROM "login_attempts" WHERE "hits" = 1`;
      assert.ok(rows.some(row => row.expires_at.getTime() > Date.now()));
    });

    await t.test("a delayed successful request cannot subtract from a newer window", async () => {
      await clear();
      await a.reserve("late-success");
      await first`UPDATE "login_attempts" SET "expires_at" = statement_timestamp() + interval '150 milliseconds'`;
      const old = await a.reserve("late-success");
      await first`SELECT pg_sleep(0.2)`;
      const replacement = await b.reserve("late-success");
      assert.equal(replacement.allowed, true);
      await old.release();
      const [row] = await first`SELECT "hits" FROM "login_attempts"`;
      assert.equal(row.hits, 1);
      await replacement.release();
      await replacement.release(); // release is idempotent
      assert.equal((await first`SELECT "hits" FROM "login_attempts"`)[0].hits, 0);
    });

    await t.test("HTTP workers share failures, exclude successes, and reject malformed bodies before parsing when full", async () => {
      await clear();
      const one = await harness({ loginAttemptStore: a });
      const two = await harness({ loginAttemptStore: b });
      const fail = (app: typeof one.app) => request(app).post("/api/admin/login").send({ username: "missing", password: "bad" });
      for (let n = 0; n < 4; n++) assert.equal((await fail(n % 2 ? one.app : two.app)).status, 401);
      for (let n = 0; n < 6; n++) assert.equal((await (n % 2 ? one : two).login()).status, 200);
      assert.equal((await first`SELECT "hits" FROM "login_attempts"`)[0].hits, 4);
      assert.equal((await fail(one.app)).status, 401);
      const denied = await request(two.app).post("/api/admin/login").set("Content-Type", "application/json").send("{");
      assert.equal(denied.status, 429);
      assert.equal(denied.body.code, "RATE_LIMITED");
      assert.ok(Number(denied.headers["retry-after"]) > 0);
      assert.ok(Number(denied.headers["retry-after"]) <= LOGIN_WINDOW_MS / 1000);
      assert.match(denied.headers.ratelimit, /r=0/);
      assert.equal((await two.login()).status, 429);
      await first`UPDATE "login_attempts" SET "expires_at" = statement_timestamp() - interval '1 second'`;
      assert.equal((await two.login()).status, 200);
    });

    await t.test("concurrent HTTP requests cannot multiply the credential-check budget", async () => {
      await clear();
      const one = await harness({ loginAttemptStore: a });
      const two = await harness({ loginAttemptStore: b });
      const results = await Promise.all(Array.from({ length: 20 }, (_, n) =>
        request(n % 2 ? one.app : two.app).post("/api/admin/login").send({ username: "missing", password: "bad" })));
      assert.equal(results.filter(r => r.status === 401).length, 5);
      assert.equal(results.filter(r => r.status === 429).length, 15);
      assert.equal(one.calls.length + two.calls.length, 5);
    });

    await t.test("IPv6 address rotation within one subnet cannot bypass the shared limit", async () => {
      await clear();
      const one = await harness({ loginAttemptStore: a });
      const two = await harness({ loginAttemptStore: b });
      for (let n = 0; n < 6; n++) {
        const response = await request(n % 2 ? one.app : two.app).post("/api/admin/login")
          .set("X-Forwarded-For", `2001:db8:1234:5600::${n + 1}`)
          .send({ username: "missing", password: "bad" });
        assert.equal(response.status, n < 5 ? 401 : 429);
      }
      const other = await request(one.app).post("/api/admin/login")
        .set("X-Forwarded-For", "2001:db8:1234:5700::1")
        .send({ username: "missing", password: "bad" });
      assert.equal(other.status, 401);
    });

    await t.test("database lock stalls time out safely without leaking query details", async () => {
      await clear();
      let unlock!: () => void;
      let ready!: () => void;
      const locked = new Promise<void>(resolve => { ready = resolve; });
      const lock = first.begin(async transaction => {
        await transaction`LOCK TABLE "login_attempts" IN ACCESS EXCLUSIVE MODE`;
        ready();
        await new Promise<void>(resolve => { unlock = resolve; });
      });
      await locked;
      try {
        const h = await harness({ loginAttemptStore: new PostgresLoginAttemptStore(
          boundedCounterQuery(connectPool({ query_timeout: 100 }))) });
        const start = Date.now();
        const response = await h.login();
        assert.equal(response.status, 503);
        assert.ok(Date.now() - start < 2000);
        assert.deepEqual(h.calls, []);
        assert.equal(response.headers["set-cookie"], undefined);
      } finally {
        unlock();
        await lock;
      }
    });

    await t.test("pool wait time is bounded and canceled queued attempts never execute", async () => {
      await clear();
      const single = connectPool({ max: 1, connectionTimeoutMillis: 100 });
      const occupied = await single.connect();
      try {
        const store = new PostgresLoginAttemptStore(boundedCounterQuery(single));
        await assert.rejects(store.reserve("queued-attempt"), /^Error: Login counter unavailable$/);
      } finally {
        occupied.release();
      }
      // A barrier on the same one-connection pool ensures canceled work has drained.
      await single.query("SELECT 1");
      assert.equal((await first`SELECT count(*)::int AS count FROM "login_attempts"`)[0].count, 0);
    });

    await t.test("active-query deadline survives when new database connections cannot open in a strict child process", async () => {
      await clear();
      let unlock!: () => void;
      let ready!: () => void;
      const locked = new Promise<void>(resolve => { ready = resolve; });
      const lock = first.begin(async transaction => {
        await transaction`LOCK TABLE "login_attempts" IN ACCESS EXCLUSIVE MODE`;
        ready();
        await new Promise<void>(resolve => { unlock = resolve; });
      });
      await locked;
      let moved = false;
      const socket = path.join(directory, ".s.PGSQL.5432");
      const child = exec(process.execPath, [
        "--unhandled-rejections=strict", "--import", "tsx",
        "server/security/fixtures/loginCounterOutageChild.ts", directory,
      ], { timeout: 15_000 });
      // Observe rejection immediately even if setup/polling fails first.
      void child.catch(() => undefined);
      try {
        let active = false;
        for (let n = 0; n < 100; n++) {
          const rows = await second`SELECT 1 FROM pg_stat_activity
            WHERE application_name = 'counter-outage-child' AND wait_event_type = 'Lock'`;
          if (rows.length) { active = true; break; }
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        assert.equal(active, true, "child must have an active blocked query before the outage");
        // Existing sockets survive, but any new cancellation connection fails.
        await rename(socket, socket + ".unavailable");
        moved = true;
        const output = await child;
        assert.match(output.stdout, /CHILD_SURVIVED_503/);
      } finally {
        if (moved) await rename(socket + ".unavailable", socket);
        unlock();
        await lock;
        await child;
      }
    });

    await t.test("an actual database outage fails closed, then recovery preserves existing failures", async () => {
      await clear();
      const h = await harness({ loginAttemptStore: new PostgresLoginAttemptStore(
        boundedCounterQuery(connectPool({ connectionTimeoutMillis: 300, query_timeout: 300 }))) });
      const fail = () => request(h.app).post("/api/admin/login").send({ username: "missing", password: "bad" });
      for (let n = 0; n < 5; n++) assert.equal((await fail()).status, 401);
      await exec("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
      started = false;
      const response = await h.login();
      assert.equal(response.status, 503);
      assert.equal(response.body.code, "LOGIN_UNAVAILABLE");
      assert.equal(response.headers["set-cookie"], undefined);
      assert.equal(h.calls.length, 5); // no credential lookup during outage
      await exec("pg_ctl", ["-D", data, "-l", log, "-o", `-k ${directory} -h '' -p 5432 -F`, "-w", "start"]);
      started = true;
      assert.equal((await fail()).status, 429);
    });
  } finally {
    await Promise.all(pools.map(pool => pool.end()));
    await Promise.all(clients.map(client => client.end({ timeout: 1 })));
    if (started) await exec("pg_ctl", ["-D", data, "-m", "immediate", "-w", "stop"]);
    await rm(directory, { recursive: true, force: true });
  }
});

test("counter errors fail closed before credential checking, but public routes stay available", async () => {
  const h = await harness({ loginAttemptStore: { reserve: async () => { throw new Error("SENSITIVE_COUNTER_ERROR"); } } });
  const result = await h.login();
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "LOGIN_UNAVAILABLE");
  assert.equal(JSON.stringify(result.body).includes("SENSITIVE_COUNTER_ERROR"), false);
  assert.equal(result.headers["set-cookie"], undefined);
  assert.deepEqual(h.calls, []);
  assert.equal((await request(h.app).get("/api/products")).status, 200);
});

test("successful-login release errors do not issue an authenticated cookie or leave a usable session", async () => {
  const h = await harness({ loginAttemptStore: { reserve: async () => ({
    allowed: true, remaining: 4, resetTime: new Date(Date.now() + LOGIN_WINDOW_MS),
    release: async () => { throw new Error("SENSITIVE_COUNTER_ERROR"); },
  }) } });
  const result = await h.login();
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "LOGIN_UNAVAILABLE");
  assert.equal(result.headers["set-cookie"], undefined);
  assert.equal((await h.agent.get("/api/admin/session")).status, 401);
  assert.ok(h.store.destroys >= 2);
});
