import { spawn } from "node:child_process";
import { open, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  MAX_PRODUCT_VIDEO_OUTPUT_BYTES,
  MAX_PRODUCT_VIDEO_UPLOAD_BYTES,
} from "../shared/uploadLimits";

export const VIDEO_CONVERSION_TIMEOUT_MS = 120_000;
const VIDEO_PROBE_TIMEOUT_MS = 15_000;
const MAX_PROBE_OUTPUT_BYTES = 1024 * 1024;
const MAX_VIDEO_HEADER_BYTES = 64 * 1024;
const STDERR_TAIL_BYTES = 12 * 1024;
const VALID_MP4_BRANDS = new Set([
  "isom", "iso2", "iso3", "iso4", "iso5", "iso6", "iso8", "iso9",
  "mp41", "mp42", "avc1", "M4V ", "M4VH", "M4VP", "dash", "cmfc", "cmfs",
]);

export type VideoProcessingErrorCode =
  | "INVALID_VIDEO"
  | "VIDEO_CONVERSION_TIMEOUT"
  | "VIDEO_OUTPUT_TOO_LARGE"
  | "VIDEO_CONVERSION_UNAVAILABLE"
  | "VIDEO_CONVERSION_FAILED";

export class VideoProcessingError extends Error {
  constructor(
    readonly code: VideoProcessingErrorCode,
    readonly statusCode: number,
    readonly publicMessage: string,
  ) {
    super(publicMessage);
    this.name = "VideoProcessingError";
  }
}

interface ProcessResult {
  stdout: Buffer;
  stderr: string;
}

interface VideoStream {
  codec_name?: string;
  codec_type?: string;
  pix_fmt?: string;
  width?: number;
  height?: number;
  duration?: string;
  side_data_list?: Array<{ side_data_type?: string; rotation?: number }>;
}

interface ProbeResult {
  format?: { format_name?: string; duration?: string };
  streams?: VideoStream[];
}

export interface ProbedVideo {
  formatName: string;
  durationSeconds: number;
  video: VideoStream;
  audio: VideoStream[];
}

function processingError(
  code: VideoProcessingErrorCode,
  statusCode: number,
  publicMessage: string,
): VideoProcessingError {
  return new VideoProcessingError(code, statusCode, publicMessage);
}

function appendTail(current: Buffer, incoming: Buffer): Buffer {
  if (incoming.length >= STDERR_TAIL_BYTES) return incoming.subarray(incoming.length - STDERR_TAIL_BYTES);
  const combined = Buffer.concat([current, incoming]);
  return combined.length > STDERR_TAIL_BYTES
    ? combined.subarray(combined.length - STDERR_TAIL_BYTES)
    : combined;
}

export async function runVideoProcess(
  executable: string,
  args: string[],
  timeoutMs: number,
  stdoutLimit = 0,
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(executable, args, { stdio: ["ignore", stdoutLimit > 0 ? "pipe" : "ignore", "pipe"] });
    } catch {
      reject(processingError(
        "VIDEO_CONVERSION_UNAVAILABLE",
        503,
        "Video conversion is temporarily unavailable. Please try again.",
      ));
      return;
    }

    const stdoutChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrTail = Buffer.alloc(0);
    let timedOut = false;
    let outputTooLarge = false;
    let spawnFailed = false;
    const killTimer = setTimeout(() => child.kill("SIGKILL"), timeoutMs + 5_000);
    killTimer.unref();
    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 1_000).unref();
    }, timeoutMs);
    timeout.unref();

    if (child.stdout && stdoutLimit > 0) {
      child.stdout.on("data", (chunk: Buffer) => {
        stdoutBytes += chunk.length;
        if (stdoutBytes > stdoutLimit) {
          outputTooLarge = true;
          child.kill("SIGKILL");
          return;
        }
        stdoutChunks.push(chunk);
      });
    }
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrTail = appendTail(stderrTail, chunk);
    });
    child.once("error", (error: NodeJS.ErrnoException) => {
      spawnFailed = true;
      clearTimeout(timeout);
      clearTimeout(killTimer);
      reject(processingError(
        error.code === "ENOENT" ? "VIDEO_CONVERSION_UNAVAILABLE" : "VIDEO_CONVERSION_FAILED",
        error.code === "ENOENT" ? 503 : 422,
        error.code === "ENOENT"
          ? "Video conversion is temporarily unavailable. Please try again."
          : "The video could not be processed. Check the file and try again.",
      ));
    });
    child.once("close", (code) => {
      clearTimeout(timeout);
      clearTimeout(killTimer);
      if (spawnFailed) return;
      if (timedOut) {
        reject(processingError(
          "VIDEO_CONVERSION_TIMEOUT",
          408,
          "Video conversion took too long. Try a shorter video.",
        ));
      } else if (outputTooLarge) {
        reject(processingError(
          "VIDEO_CONVERSION_FAILED",
          422,
          "The video could not be processed. Check the file and try again.",
        ));
      } else if (code !== 0) {
        reject(processingError(
          "VIDEO_CONVERSION_FAILED",
          422,
          "The video could not be processed. Check the file and try again.",
        ));
      } else {
        resolve({ stdout: Buffer.concat(stdoutChunks), stderr: stderrTail.toString("utf8") });
      }
    });
  });
}

export function hasMp4FileSignature(bytes: Buffer): boolean {
  return getFtypBrands(bytes).some((brand) => VALID_MP4_BRANDS.has(brand));
}

export function hasQuickTimeFileSignature(bytes: Buffer): boolean {
  return getFtypBrands(bytes).includes("qt  ");
}

function getFtypBrands(bytes: Buffer): string[] {
  if (bytes.length < 16 || bytes.subarray(4, 8).toString("ascii") !== "ftyp") return [];
  const boxSize = bytes.readUInt32BE(0);
  if (boxSize < 16 || boxSize > bytes.length || (boxSize - 16) % 4 !== 0) return [];

  const brands: string[] = [];
  for (let offset = 8; offset + 4 <= boxSize; offset += offset === 8 ? 8 : 4) {
    brands.push(bytes.subarray(offset, offset + 4).toString("ascii"));
  }
  return brands;
}

export async function readVideoHeader(filePath: string): Promise<Buffer> {
  const file = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(MAX_VIDEO_HEADER_BYTES);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

export async function hasFastStartMetadata(filePath: string): Promise<boolean> {
  const file = await open(filePath, "r");
  try {
    const fileSize = (await file.stat()).size;
    let offset = 0;
    let foundMediaData = false;

    while (offset + 8 <= fileSize) {
      const header = Buffer.alloc(32);
      const { bytesRead } = await file.read(header, 0, header.length, offset);
      if (bytesRead < 8) return false;

      let boxSize = header.readUInt32BE(0);
      const boxType = header.subarray(4, 8).toString("ascii");
      let headerSize = 8;
      if (boxSize === 1) {
        if (bytesRead < 16) return false;
        const high = header.readUInt32BE(8);
        const low = header.readUInt32BE(12);
        boxSize = high * 2 ** 32 + low;
        headerSize = 16;
        if (!Number.isSafeInteger(boxSize)) return false;
      } else if (boxSize === 0) {
        boxSize = fileSize - offset;
      }
      if (boxType === "uuid") headerSize += 16;
      if (boxSize < headerSize || offset + boxSize > fileSize) return false;
      if (boxType === "moov") return !foundMediaData;
      if (boxType === "mdat") foundMediaData = true;
      offset += boxSize;
    }
    return false;
  } finally {
    await file.close();
  }
}

export async function probeVideoFile(filePath: string): Promise<ProbedVideo> {
  const result = await runVideoProcess(
    "ffprobe",
    ["-v", "error", "-show_streams", "-show_format", "-of", "json", filePath],
    VIDEO_PROBE_TIMEOUT_MS,
    MAX_PROBE_OUTPUT_BYTES,
  );
  let probe: ProbeResult;
  try {
    probe = JSON.parse(result.stdout.toString("utf8")) as ProbeResult;
  } catch {
    throw processingError(
      "INVALID_VIDEO",
      422,
      "The video could not be read. Choose a valid MOV, MP4, or WebM file.",
    );
  }

  const formatName = probe.format?.format_name ?? "";
  const streams = probe.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === "video");
  const audio = streams.filter((stream) => stream.codec_type === "audio");
  const durationSeconds = Number(video?.duration ?? probe.format?.duration);
  if (!video || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw processingError(
      "INVALID_VIDEO",
      422,
      "The video could not be read. Choose a valid MOV, MP4, or WebM file.",
    );
  }
  return { formatName, durationSeconds, video, audio };
}

function hasDisplayRotation(video: VideoStream): boolean {
  return video.side_data_list?.some((item) =>
    item.side_data_type?.toLowerCase().includes("display matrix")
    || typeof item.rotation === "number" && item.rotation !== 0,
  ) ?? false;
}

function usesMp4CompatibleCodecs(input: ProbedVideo): boolean {
  return input.video.codec_name === "h264"
    && input.video.pix_fmt === "yuv420p"
    && input.audio.every((stream) => stream.codec_name === "aac");
}

function hasMp4Container(formatName: string): boolean {
  const formats = formatName.split(",");
  return formats.includes("mp4") || formats.includes("mov");
}

async function validateOutput(
  outputPath: string,
  source: ProbedVideo,
  hadAudio: boolean,
  maxOutputBytes: number,
): Promise<void> {
  const outputStat = await stat(outputPath).catch(() => undefined);
  if (!outputStat || outputStat.size < 16) {
    throw processingError(
      "VIDEO_CONVERSION_FAILED",
      422,
      "The converted video could not be validated. Please try another file.",
    );
  }
  if (outputStat.size > maxOutputBytes) {
    throw processingError(
      "VIDEO_OUTPUT_TOO_LARGE",
      413,
      "The converted video exceeds the 50 MiB storage limit.",
    );
  }

  const header = await readVideoHeader(outputPath);
  if (!hasMp4FileSignature(header)) {
    throw processingError(
      "VIDEO_CONVERSION_FAILED",
      422,
      "The converted video could not be validated. Please try another file.",
    );
  }

  const output = await probeVideoFile(outputPath);
  const expectedDurationDifference = Math.max(1, source.durationSeconds * 0.01);
  if (
    !hasMp4Container(output.formatName)
    || output.video.codec_name !== "h264"
    || output.video.pix_fmt !== "yuv420p"
    || (hadAudio && output.audio.some((stream) => stream.codec_name !== "aac"))
    || (hadAudio && !output.audio.some((stream) => stream.codec_name === "aac"))
    || (!hadAudio && output.audio.length > 0)
    || Math.abs(output.durationSeconds - source.durationSeconds) > expectedDurationDifference
    || !(await hasFastStartMetadata(outputPath))
  ) {
    throw processingError(
      "VIDEO_CONVERSION_FAILED",
      422,
      "The converted video could not be validated. Please try another file.",
    );
  }
}

export async function convertVideoToMp4(
  sourcePath: string,
  sourceMimeType: string,
  tempDir: string,
  options: { timeoutMs?: number; maxOutputBytes?: number } = {},
): Promise<string> {
  const timeoutMs = options.timeoutMs ?? VIDEO_CONVERSION_TIMEOUT_MS;
  const maxOutputBytes = options.maxOutputBytes ?? MAX_PRODUCT_VIDEO_OUTPUT_BYTES;
  const sourceStat = await stat(sourcePath);
  if (sourceStat.size > MAX_PRODUCT_VIDEO_UPLOAD_BYTES) {
    throw processingError(
      "VIDEO_OUTPUT_TOO_LARGE",
      413,
      "The video exceeds the 50 MiB upload limit.",
    );
  }

  const source = await probeVideoFile(sourcePath);
  const hadAudio = source.audio.length > 0;
  const canRemux = usesMp4CompatibleCodecs(source) && !hasDisplayRotation(source.video);
  const isMp4Upload = sourceMimeType === "video/mp4";
  const isCompliantMp4 = isMp4Upload && canRemux && await hasFastStartMetadata(sourcePath);
  if (isCompliantMp4) {
    await validateOutput(sourcePath, source, hadAudio, maxOutputBytes);
    return sourcePath;
  }

  const outputPath = join(tempDir, "converted.mp4");
  const remux = canRemux;
  const args = [
    "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
    "-i", sourcePath,
    "-map", "0:v:0", "-map", "0:a?",
  ];

  if (remux) {
    args.push("-c", "copy");
  } else {
    args.push(
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      "-threads:v", "2",
      "-c:a", "aac",
      "-b:a", "128k",
    );
  }
  args.push(
    "-movflags", "+faststart",
    "-fs", String(maxOutputBytes),
    "-f", "mp4",
    outputPath,
  );

  await runVideoProcess("ffmpeg", args, timeoutMs);
  await validateOutput(outputPath, source, hadAudio, maxOutputBytes);
  return outputPath;
}
