import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  convertVideoToMp4,
  probeVideoFile,
  runVideoProcess,
  VIDEO_CONVERSION_TIMEOUT_MS,
  VideoProcessingError,
} from "./video-conversion";

let fixtureDir: string;
let mp4Path: string;
let movPath: string;
let isoBrandMovPath: string;
let rotatedMovPath: string;
let silentMovPath: string;
let webmPath: string;

async function createFixture(
  path: string,
  format: "mp4" | "mov" | "webm",
  options: { audio?: boolean; rotate?: boolean; brand?: string } = {},
): Promise<void> {
  const audio = options.audio ?? true;
  const rawPath = options.rotate ? join(fixtureDir, "rotation-source.mov") : path;
  const args = [
    "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
    "-f", "lavfi", "-i", "testsrc2=size=160x90:rate=12",
  ];
  if (audio) args.push("-f", "lavfi", "-i", "sine=frequency=440:sample_rate=44100");
  args.push("-t", "1");

  if (format === "webm") {
    args.push("-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "200k");
    if (audio) args.push("-c:a", "libopus", "-b:a", "48k");
  } else {
    args.push("-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p");
    if (audio) args.push("-c:a", "aac", "-b:a", "64k");
    if (options.rotate) args.push("-metadata:s:v:0", "rotate=90");
    if (options.brand) args.push("-brand", options.brand);
    if (format === "mp4") args.push("-movflags", "+faststart");
  }
  args.push("-f", format, rawPath);
  await runVideoProcess("ffmpeg", args, 30_000);
  if (options.rotate) {
    await runVideoProcess(
      "ffmpeg",
      [
        "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
        "-display_rotation", "90", "-i", rawPath, "-c", "copy", path,
      ],
      30_000,
    );
  }
}

before(async () => {
  fixtureDir = await mkdtemp(join(tmpdir(), "deedozeeyo-video-tests-"));
  mp4Path = join(fixtureDir, "compliant.mp4");
  movPath = join(fixtureDir, "source.mov");
  isoBrandMovPath = join(fixtureDir, "iso-brand.mov");
  rotatedMovPath = join(fixtureDir, "rotated.mov");
  silentMovPath = join(fixtureDir, "silent.mov");
  webmPath = join(fixtureDir, "source.webm");
  await Promise.all([
    createFixture(mp4Path, "mp4"),
    createFixture(movPath, "mov"),
    createFixture(isoBrandMovPath, "mov", { brand: "isom" }),
    createFixture(rotatedMovPath, "mov", { rotate: true }),
    createFixture(silentMovPath, "mov", { audio: false }),
    createFixture(webmPath, "webm"),
  ]);
});

after(async () => {
  if (fixtureDir) await rm(fixtureDir, { recursive: true, force: true });
});

test("already compliant fast-start MP4 is passed through without re-encoding", async () => {
  const beforeHash = createHash("sha256").update(await readFile(mp4Path)).digest("hex");
  const outputPath = await convertVideoToMp4(mp4Path, "video/mp4", fixtureDir);
  const afterHash = createHash("sha256").update(await readFile(outputPath)).digest("hex");
  assert.equal(outputPath, mp4Path);
  assert.equal(afterHash, beforeHash);
});

test("QuickTime MOV is converted or remuxed into validated MP4", async () => {
  const outputPath = await convertVideoToMp4(movPath, "video/quicktime", fixtureDir);
  const output = await probeVideoFile(outputPath);
  assert.notEqual(outputPath, movPath);
  assert.ok(output.formatName.split(",").some((format) => format === "mp4" || format === "mov"));
  assert.equal(output.video.codec_name, "h264");
  assert.equal(output.video.pix_fmt, "yuv420p");
  assert.ok(output.audio.some((stream) => stream.codec_name === "aac"));
});

test("MOV files using an ISO media brand are accepted and stored as MP4", async () => {
  const outputPath = await convertVideoToMp4(isoBrandMovPath, "video/quicktime", fixtureDir);
  const output = await probeVideoFile(outputPath);
  assert.notEqual(outputPath, isoBrandMovPath);
  assert.equal(output.video.codec_name, "h264");
  assert.equal(output.video.pix_fmt, "yuv420p");
});

test("WebM video and audio are transcoded to H.264 and AAC", async () => {
  const outputPath = await convertVideoToMp4(webmPath, "video/webm", fixtureDir);
  const output = await probeVideoFile(outputPath);
  assert.equal(output.video.codec_name, "h264");
  assert.equal(output.video.pix_fmt, "yuv420p");
  assert.ok(output.audio.some((stream) => stream.codec_name === "aac"));
});

test("MOV display rotation is preserved without cropping or stretching", async () => {
  const source = await probeVideoFile(rotatedMovPath);
  const outputPath = await convertVideoToMp4(rotatedMovPath, "video/quicktime", fixtureDir);
  const output = await probeVideoFile(outputPath);
  assert.ok(source.video.side_data_list?.some((item) => item.side_data_type?.includes("Display Matrix")));
  assert.equal(output.video.width, 90);
  assert.equal(output.video.height, 160);
});

test("silent source stays silent after conversion", async () => {
  const outputPath = await convertVideoToMp4(silentMovPath, "video/quicktime", fixtureDir);
  const output = await probeVideoFile(outputPath);
  assert.equal(output.audio.length, 0);
});

test("conversion process is stopped when the timeout is reached", async () => {
  await assert.rejects(
    runVideoProcess(process.execPath, ["-e", "setTimeout(() => {}, 5000)"], 25),
    (error: unknown) => error instanceof VideoProcessingError
      && error.code === "VIDEO_CONVERSION_TIMEOUT"
      && error.statusCode === 408,
  );
  assert.equal(VIDEO_CONVERSION_TIMEOUT_MS, 120_000);
});

test("source upload size is enforced before conversion", async () => {
  const oversizedPath = join(fixtureDir, "oversized.mov");
  await writeFile(oversizedPath, Buffer.alloc(51 * 1024 * 1024));
  await assert.rejects(
    convertVideoToMp4(oversizedPath, "video/quicktime", fixtureDir),
    (error: unknown) => error instanceof VideoProcessingError && error.statusCode === 413,
  );
});

test("MP4 output size is enforced before the upload layer can store it", async () => {
  await assert.rejects(
    convertVideoToMp4(mp4Path, "video/mp4", fixtureDir, { maxOutputBytes: 100 }),
    (error: unknown) => error instanceof VideoProcessingError && error.statusCode === 413,
  );
});
