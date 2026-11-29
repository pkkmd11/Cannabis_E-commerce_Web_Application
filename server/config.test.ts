import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveDatabaseUrl } from "./config";

test("uses NEW_PG_DATABASE_URL when it is the only configured URL", () => {
  assert.equal(
    resolveDatabaseUrl({ NEW_PG_DATABASE_URL: "postgres://new-db" }),
    "postgres://new-db",
  );
});

test("uses DATABASE_URL when it is the only configured URL", () => {
  assert.equal(
    resolveDatabaseUrl({ DATABASE_URL: "postgres://database" }),
    "postgres://database",
  );
});

test("prefers NEW_PG_DATABASE_URL when both URLs are configured", () => {
  assert.equal(
    resolveDatabaseUrl({
      NEW_PG_DATABASE_URL: "postgres://new-db",
      DATABASE_URL: "postgres://database",
    }),
    "postgres://new-db",
  );
});

test("treats blank values as missing and explains how to configure a URL", () => {
  assert.throws(
    () => resolveDatabaseUrl({ NEW_PG_DATABASE_URL: "  ", DATABASE_URL: "" }),
    /Database URL is required\. Set NEW_PG_DATABASE_URL or DATABASE_URL\./,
  );
});
