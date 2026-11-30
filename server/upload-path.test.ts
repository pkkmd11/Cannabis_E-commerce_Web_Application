import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveContainedFilePath } from "./upload-path";

const temporaryDirectories: string[] = [];

async function createTemporaryDirectory(prefix: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), prefix));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

test("accepts a converted video located inside the request temp directory", async () => {
  const tempDirectory = await createTemporaryDirectory("deedozeeyo-upload-test-");
  const outputPath = join(tempDirectory, "converted.mp4");
  await writeFile(outputPath, "mp4");

  assert.equal(await resolveContainedFilePath(tempDirectory, outputPath), outputPath);
});

test("rejects a processor output outside the request temp directory", async () => {
  const tempDirectory = await createTemporaryDirectory("deedozeeyo-upload-test-");
  const outsideDirectory = await createTemporaryDirectory("deedozeeyo-outside-test-");
  const outsidePath = join(outsideDirectory, "converted.mp4");
  await writeFile(outsidePath, "mp4");

  await assert.rejects(
    resolveContainedFilePath(tempDirectory, outsidePath),
    /inside its temporary directory/,
  );
});

test("rejects a symlink inside the temp directory that resolves outside it", async () => {
  const tempDirectory = await createTemporaryDirectory("deedozeeyo-upload-test-");
  const outsideDirectory = await createTemporaryDirectory("deedozeeyo-outside-test-");
  const outsidePath = join(outsideDirectory, "converted.mp4");
  const symlinkPath = join(tempDirectory, "converted.mp4");
  await writeFile(outsidePath, "mp4");
  await symlink(outsidePath, symlinkPath);

  await assert.rejects(
    resolveContainedFilePath(tempDirectory, symlinkPath),
    /inside its temporary directory/,
  );
});

test("rejects the temp directory itself instead of a file within it", async () => {
  const tempDirectory = await createTemporaryDirectory("deedozeeyo-upload-test-");
  await mkdir(join(tempDirectory, "nested"));

  await assert.rejects(
    resolveContainedFilePath(tempDirectory, tempDirectory),
    /inside its temporary directory/,
  );
});
