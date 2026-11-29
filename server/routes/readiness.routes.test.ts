import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { createServer } from "node:http";
import { test } from "node:test";
import { registerReadinessRoute } from "./readiness.routes";

async function withReadinessEndpoint(
  checkDatabase: () => Promise<unknown>,
  run: (url: string) => Promise<void>,
): Promise<void> {
  const app = express();
  registerReadinessRoute(app, checkDatabase);
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const address = server.address();
    assert(address && typeof address === "object");
    await run(`http://127.0.0.1:${address.port}/health/ready`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("readiness endpoint returns ready when the database check succeeds", async () => {
  await withReadinessEndpoint(async () => undefined, async (url) => {
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ready" });
  });
});

test("readiness endpoint reports database failures without exposing error details", async () => {
  const sensitiveConnectionDetail = "postgres://private-user:private-password@db";

  await withReadinessEndpoint(
    async () => {
      throw new Error(sensitiveConnectionDetail);
    },
    async (url) => {
      const response = await fetch(url);
      const body = await response.text();

      assert.equal(response.status, 503);
      assert.deepEqual(JSON.parse(body), { status: "not_ready" });
      assert.equal(body.includes(sensitiveConnectionDetail), false);
      assert.equal(response.headers.get("content-type")?.includes("application/json"), true);
    },
  );
});

test("readiness endpoint recovers after a transient database failure", async () => {
  let databaseAvailable = false;

  await withReadinessEndpoint(
    async () => {
      if (!databaseAvailable) {
        throw new Error("database temporarily unavailable");
      }
    },
    async (url) => {
      const unavailableResponse = await fetch(url);
      assert.equal(unavailableResponse.status, 503);
      assert.deepEqual(await unavailableResponse.json(), { status: "not_ready" });

      databaseAvailable = true;

      const recoveredResponse = await fetch(url);
      assert.equal(recoveredResponse.status, 200);
      assert.deepEqual(await recoveredResponse.json(), { status: "ready" });
    },
  );
});
