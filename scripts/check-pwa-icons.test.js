import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, copyFile, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, test } from "node:test";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const checkerPath = path.join(repositoryRoot, "scripts", "check-pwa-icons.js");
const fixtures = new Set();

function png(width, height) {
  const buffer = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer);
  buffer.write("IHDR", 12, "ascii");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

async function createFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "pwa-icon-check-"));
  fixtures.add(root);

  const scriptsDir = path.join(root, "scripts");
  const publicDir = path.join(root, "client", "public");
  const iconsDir = path.join(publicDir, "icons");
  await Promise.all([
    mkdir(scriptsDir, { recursive: true }),
    mkdir(iconsDir, { recursive: true }),
  ]);
  await copyFile(checkerPath, path.join(scriptsDir, "check-pwa-icons.js"));

  const icons = [180, 192, 512].map((size) => ({
    src: `/icons/icon-${size}.png`,
    sizes: `${size}x${size}`,
    type: "image/png",
  }));
  await writeFile(path.join(publicDir, "site.webmanifest"), JSON.stringify({ icons }));
  await writeFile(
    path.join(root, "client", "index.html"),
    '<link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png">',
  );
  await Promise.all(
    [180, 192, 512].map((size) =>
      writeFile(path.join(iconsDir, `icon-${size}.png`), png(size, size)),
    ),
  );

  return { root, publicDir, iconsDir };
}

function runChecker(root) {
  return spawnSync(
    process.execPath,
    [path.join(root, "scripts", "check-pwa-icons.js")],
    { encoding: "utf8" },
  );
}

afterEach(async () => {
  await Promise.all([...fixtures].map((root) => rm(root, { recursive: true, force: true })));
  fixtures.clear();
});

test("accepts a valid isolated PWA icon fixture", async () => {
  const { root } = await createFixture();
  const result = runChecker(root);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PWA manifest.*are valid/);
});

test("rejects a missing Apple touch icon link", async () => {
  const { root } = await createFixture();
  await writeFile(path.join(root, "client", "index.html"), "<html><head></head></html>");

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /must declare exactly one apple-touch-icon link; found 0/);
});

test("rejects duplicate Apple touch icon links", async () => {
  const { root } = await createFixture();
  await writeFile(
    path.join(root, "client", "index.html"),
    [
      '<link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png">',
      '<link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png">',
    ].join("\n"),
  );

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /must declare exactly one apple-touch-icon link; found 2/);
});

test("rejects incorrect Apple touch icon size metadata", async () => {
  const { root } = await createFixture();
  await writeFile(
    path.join(root, "client", "index.html"),
    '<link rel="apple-touch-icon" sizes="167x167" href="/icons/icon-180.png">',
  );

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Apple touch icon link 1 must declare sizes "180x180"; found 167x167/);
});

test("rejects an incorrect Apple touch icon target", async () => {
  const { root } = await createFixture();
  await writeFile(
    path.join(root, "client", "index.html"),
    '<link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-192.png">',
  );

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /Apple touch icon link 1 must reference \/icons\/icon-180\.png; found \/icons\/icon-192\.png/,
  );
});

test("rejects invalid manifest JSON", async () => {
  const { root, publicDir } = await createFixture();
  await writeFile(path.join(publicDir, "site.webmanifest"), "{ not valid JSON");

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Could not parse client\/public\/site\.webmanifest/);
});

test("rejects a missing icon referenced by the manifest", async () => {
  const { root, publicDir } = await createFixture();
  await writeFile(
    path.join(publicDir, "site.webmanifest"),
    JSON.stringify({
      icons: [{ src: "/icons/missing.png", sizes: "180x180", type: "image/png" }],
    }),
  );

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Manifest icon 1 file does not exist: \/icons\/missing\.png/);
});

test("rejects traversal paths before resolving files outside the public directory", async () => {
  const { root, publicDir } = await createFixture();
  await writeFile(path.join(root, "client", "outside.png"), png(180, 180));
  await writeFile(path.join(publicDir, "outside.png"), png(180, 180));
  await writeFile(
    path.join(publicDir, "site.webmanifest"),
    JSON.stringify({
      icons: [{ src: "/../outside.png", sizes: "180x180", type: "image/png" }],
    }),
  );

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /Manifest icon 1: icon src must not contain path traversal segments: \/\.\.\/outside\.png/,
  );
});

test("rejects encoded traversal paths", async () => {
  const { root, publicDir } = await createFixture();
  await writeFile(
    path.join(publicDir, "site.webmanifest"),
    JSON.stringify({
      icons: [{ src: "/%2e%2e/outside.png", sizes: "180x180", type: "image/png" }],
    }),
  );

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /icon src must not contain path traversal segments/);
});

for (const src of ["//example.com/icon.png", "icons/icon-180.png"]) {
  test(`rejects non-local manifest icon URL ${JSON.stringify(src)}`, async () => {
    const { root, publicDir } = await createFixture();
    await writeFile(
      path.join(publicDir, "site.webmanifest"),
      JSON.stringify({
        icons: [{ src, sizes: "180x180", type: "image/png" }],
      }),
    );

    const result = runChecker(root);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /icon src must be a same-origin path beginning with "\/"/);
  });
}

test("rejects icon dimensions that do not match the required size", async () => {
  const { root, iconsDir } = await createFixture();
  await writeFile(path.join(iconsDir, "icon-192.png"), png(191, 192));

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /\/icons\/icon-192\.png must be 192x192; found 191x192/);
});

test("rejects non-PNG data stored at an icon path", async () => {
  const { root, iconsDir } = await createFixture();
  await writeFile(path.join(iconsDir, "icon-512.png"), "not a PNG file");

  const result = runChecker(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /\/icons\/icon-512\.png is not a valid PNG image/);
});
