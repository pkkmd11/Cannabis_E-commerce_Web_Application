import type { Express, RequestHandler } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdtemp, open as openFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { requireAdmin } from "../middleware/requireAdmin";
import { createAdminActionLimiter } from "../security/rateLimits";
import {
  convertVideoToMp4,
  hasQuickTimeFileSignature,
  readVideoHeader,
  VideoProcessingError,
} from "../video-conversion";
import {
  resolveContainedFilePath,
  VIDEO_CONVERTED_FILE_NAME,
  type VideoOutputKind,
} from "../upload-path";
import {
  MAX_PRODUCT_IMAGE_UPLOAD_BYTES,
  MAX_PRODUCT_IMAGE_UPLOAD_FILES,
  MAX_PRODUCT_VIDEO_UPLOAD_BYTES,
  MAX_PRODUCT_VIDEO_UPLOAD_FILES,
} from "../../shared/uploadLimits";

export const MAX_UPLOAD_FILES = MAX_PRODUCT_IMAGE_UPLOAD_FILES;
export const MAX_IMAGE_BYTES = MAX_PRODUCT_IMAGE_UPLOAD_BYTES;
export const MAX_VIDEO_BYTES = MAX_PRODUCT_VIDEO_UPLOAD_BYTES;
export const MAX_VIDEO_FILES = MAX_PRODUCT_VIDEO_UPLOAD_FILES;

const imageExtensions: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp",
};
const videoExtensions: Record<string, string> = {
  "video/mp4": "mp4", "video/webm": "mp4", "video/quicktime": "mp4", "video/x-quicktime": "mp4",
};
const validMp4Brands = new Set([
  "isom", "iso2", "iso3", "iso4", "iso5", "iso6", "iso8", "iso9",
  "mp41", "mp42", "avc1", "M4V ", "M4VH", "M4VP", "dash", "cmfc", "cmfs",
]);

export interface UploadOptions {
  file: Buffer | Readable;
  fileName: string;
  contentType: string;
  folder: "products-images" | "products-video";
  contentLength?: number;
}
export type UploadFile = (options: UploadOptions) => Promise<string>;

export interface VideoProcessorInput {
  sourcePath: string;
  sourceMimeType: string;
  tempDir: string;
}
export type VideoProcessor = (input: VideoProcessorInput) => Promise<VideoOutputKind>;

const defaultVideoProcessor: VideoProcessor = async ({ sourcePath, sourceMimeType, tempDir }) => {
  const outputPath = await convertVideoToMp4(sourcePath, sourceMimeType, tempDir);
  if (outputPath === sourcePath) return "source";
  if (outputPath === join(tempDir, VIDEO_CONVERTED_FILE_NAME)) return "converted";
  throw new Error("Video processor returned an unexpected output");
};

interface UploadRequest extends Express.Request {
  uploadTempDir?: string;
}

export function matchesImageSignature(file: Express.Multer.File): boolean {
  const bytes = file.buffer;
  if (file.mimetype === "image/jpeg") return bytes.length >= 3 && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (file.mimetype === "image/png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (file.mimetype === "image/gif") return ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"));
  if (file.mimetype === "image/webp") return bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

function hasMp4Signature(bytes: Buffer): boolean {
  if (bytes.length < 16 || bytes.subarray(4, 8).toString("ascii") !== "ftyp") return false;
  const boxSize = bytes.readUInt32BE(0);
  if (boxSize < 16 || boxSize > bytes.length || (boxSize - 16) % 4 !== 0) return false;
  for (let offset = 8; offset + 4 <= boxSize; offset += offset === 8 ? 8 : 4) {
    if (validMp4Brands.has(bytes.subarray(offset, offset + 4).toString("ascii"))) return true;
  }
  return false;
}

function readEbmlVint(
  bytes: Buffer,
  offset: number,
  keepMarker: boolean,
): { value: number; length: number } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first === 0) return null;

  let length = 1;
  let marker = 0x80;
  while (length <= 8 && (first & marker) === 0) {
    length++;
    marker >>= 1;
  }
  if (length > 8 || (!keepMarker && length > 4) || offset + length > bytes.length) return null;

  let value = keepMarker ? first : first & (marker - 1);
  for (let index = 1; index < length; index++) {
    value = value * 256 + bytes[offset + index];
  }
  if (!Number.isSafeInteger(value)) return null;
  return { value, length };
}

function hasWebmSignature(bytes: Buffer): boolean {
  const headerId = readEbmlVint(bytes, 0, true);
  if (!headerId || headerId.value !== 0x1a45dfa3) return false;

  const headerSize = readEbmlVint(bytes, headerId.length, false);
  if (!headerSize || headerSize.value > 64 * 1024) return false;
  const headerStart = headerId.length + headerSize.length;
  const headerEnd = headerStart + headerSize.value;
  if (headerEnd > bytes.length) return false;

  let offset = headerStart;
  while (offset < headerEnd) {
    const elementId = readEbmlVint(bytes, offset, true);
    if (!elementId) return false;
    offset += elementId.length;

    const elementSize = readEbmlVint(bytes, offset, false);
    if (!elementSize) return false;
    offset += elementSize.length;
    const elementEnd = offset + elementSize.value;
    if (elementEnd > headerEnd) return false;

    if (elementId.value === 0x4282) {
      return elementSize.value === 4 && bytes.subarray(offset, elementEnd).toString("ascii") === "webm";
    }
    offset = elementEnd;
  }
  return false;
}

export function matchesVideoSignature(file: Express.Multer.File): boolean {
  if (file.mimetype === "video/mp4") return hasMp4Signature(file.buffer);
  if (file.mimetype === "video/webm") return hasWebmSignature(file.buffer);
  if (file.mimetype === "video/quicktime" || file.mimetype === "video/x-quicktime") {
    // Some valid MOV containers use an ISO base-media brand (for example isom)
    // instead of the traditional "qt  " brand. FFprobe validates the container
    // and stream after this bounded header check.
    return hasQuickTimeFileSignature(file.buffer) || hasMp4Signature(file.buffer);
  }
  return false;
}

async function cleanupUploadTempDir(req: UploadRequest): Promise<void> {
  const tempDir = req.uploadTempDir;
  if (!tempDir) return;
  await rm(tempDir, { recursive: true, force: true });
  if (req.uploadTempDir === tempDir) delete req.uploadTempDir;
}

export function registerUploadRoutes(
  app: Express,
  uploadFile: UploadFile,
  beforeParse?: RequestHandler,
  processVideo: VideoProcessor = defaultVideoProcessor,
) {
  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_UPLOAD_FILES, fields: 0, parts: MAX_UPLOAD_FILES },
    fileFilter: (_req, file, done) => {
      if (!imageExtensions[file.mimetype]) {
        done(Object.assign(new Error("Unsupported image format"), { status: 415 }));
      } else done(null, true);
    },
  }).array("files", MAX_UPLOAD_FILES);
  const videoUpload = multer({
    storage: multer.diskStorage({
      destination: (req, _file, done) => {
        const tempDir = (req as UploadRequest).uploadTempDir;
        if (!tempDir) { done(new Error("Video upload temporary directory is unavailable"), ""); return; }
        done(null, tempDir);
      },
      filename: (_req, _file, done) => done(null, `${randomUUID()}.source`),
    }),
    limits: { fileSize: MAX_VIDEO_BYTES, files: MAX_VIDEO_FILES, fields: 0, parts: MAX_VIDEO_FILES },
    fileFilter: (_req, file, done) => {
      if (!videoExtensions[file.mimetype]) {
        done(Object.assign(new Error("Unsupported video format"), { status: 415 }));
      } else done(null, true);
    },
  }).single("files");
  // Images remain in memory, capped at 80 MiB per request. Videos use disk-backed temporary files.
  let active = 0;
  const capacity: RequestHandler = (_req, res, next) => {
    if (active >= 2) { res.status(429).json({ message: "Uploads are busy. Please try again.", code: "UPLOAD_BUSY" }); return; }
    active++;
    let released = false;
    const release = () => { if (!released) { active--; released = true; } };
    res.once("finish", release);
    res.once("close", release);
    next();
  };
  // Bound CPU and temporary-disk usage to one active conversion per app instance.
  let activeVideoConversions = 0;
  const videoConversionCapacity: RequestHandler = (req, res, next) => {
    if ((req.get("x-upload-kind") ?? "image") !== "video") { next(); return; }
    if (activeVideoConversions >= 1) {
      res.status(429).json({ message: "A video is already being processed. Please try again shortly.", code: "VIDEO_CONVERSION_BUSY" });
      return;
    }
    activeVideoConversions++;
    let released = false;
    const release = () => {
      if (!released) {
        activeVideoConversions--;
        released = true;
      }
    };
    res.once("finish", release);
    res.once("close", release);
    next();
  };
  const observe: RequestHandler = beforeParse ?? ((_req, _res, next) => next());
  const parseUpload: RequestHandler = (req, res, next) => {
    const kind = req.get("x-upload-kind") ?? "image";
    if (kind === "video") {
      const uploadReq = req as UploadRequest;
      void mkdtemp(join(tmpdir(), "deedozeeyo-video-")).then((tempDir) => {
        uploadReq.uploadTempDir = tempDir;
        if (req.aborted) {
          void cleanupUploadTempDir(uploadReq).catch(() => {
            console.error("Temporary video files could not be cleaned");
          });
          return;
        }
        req.once("aborted", () => {
          void cleanupUploadTempDir(uploadReq).catch(() => {
            console.error("Temporary video files could not be cleaned");
          });
        });
        videoUpload(req, res, (error) => {
          if (!error) { next(); return; }
          void cleanupUploadTempDir(uploadReq)
            .catch(() => { console.error("Temporary video files could not be cleaned"); })
            .finally(() => next(error));
        });
      }).catch(next);
      return;
    }
    if (kind === "image") { imageUpload(req, res, next); return; }
    res.status(400).json({ message: "Unsupported upload type", code: "INVALID_UPLOAD" });
  };

  app.post("/api/upload", requireAdmin, createAdminActionLimiter(30), capacity, videoConversionCapacity, observe, parseUpload,
    async (req, res) => {
      const kind = req.get("x-upload-kind") ?? "image";
      const uploadReq = req as UploadRequest;
      try {
        if (kind === "video") {
          const file = req.file;
          const tempDir = uploadReq.uploadTempDir;
          if (!file?.path || !tempDir) {
            res.status(400).json({ message: "No video file provided", code: "INVALID_UPLOAD" });
            return;
          }

          const sourceHeader = await readVideoHeader(file.path);
          const sourceFile = { ...file, buffer: sourceHeader } as Express.Multer.File;
          if (!matchesVideoSignature(sourceFile)) {
            res.status(400).json({ message: "File content does not match its format", code: "INVALID_UPLOAD" });
            return;
          }

          const outputKind = await processVideo({
            sourcePath: file.path,
            sourceMimeType: file.mimetype,
            tempDir,
          });
          const candidatePath = outputKind === "source"
            ? file.path
            : outputKind === "converted"
              ? join(tempDir, VIDEO_CONVERTED_FILE_NAME)
              : null;
          if (!candidatePath) throw new Error("Video processor returned an invalid output kind");
          const outputPath = await resolveContainedFilePath(tempDir, candidatePath);
          const outputHandle = await openFile(outputPath, constants.O_RDONLY | constants.O_NOFOLLOW);
          try {
            const outputStats = await outputHandle.stat();
            if (!outputStats.isFile()) throw new Error("Video output must be a regular file");
            if (outputStats.size > MAX_VIDEO_BYTES) {
              res.status(413).json({ message: "The converted video exceeds the 50 MiB storage limit.", code: "VIDEO_OUTPUT_TOO_LARGE" });
              return;
            }
            const outputHeader = await readVideoHeader(outputPath);
            if (!hasMp4Signature(outputHeader)) {
              res.status(422).json({ message: "The converted video could not be validated. Please try another file.", code: "VIDEO_CONVERSION_FAILED" });
              return;
            }

            const stream = outputHandle.createReadStream({ autoClose: false });
            let url: string;
            try {
              url = await uploadFile({
                file: stream,
                contentLength: outputStats.size,
                contentType: "video/mp4",
                folder: "products-video",
                fileName: `${randomUUID()}.mp4`,
              });
            } finally {
              stream.destroy();
            }
            await cleanupUploadTempDir(uploadReq);
            res.json({ urls: [url] });
          } finally {
            await outputHandle.close();
          }
          return;
        }

        const files = req.files as Express.Multer.File[] | undefined;
        if (!files?.length) {
          res.status(400).json({ message: "No files provided", code: "INVALID_UPLOAD" });
          return;
        }
        // Validate the ENTIRE image batch before any R2 write.
        if (!files.every(matchesImageSignature)) {
          res.status(400).json({ message: "File content does not match its format", code: "INVALID_UPLOAD" });
          return;
        }
        const urls: string[] = [];
        for (const file of files) {
          urls.push(await uploadFile({
            file: file.buffer,
            contentType: file.mimetype,
            folder: "products-images",
            fileName: `${randomUUID()}.${imageExtensions[file.mimetype]}`,
          }));
        }
        res.json({ urls });
      } catch (error) {
        if (error instanceof VideoProcessingError) {
          await cleanupUploadTempDir(uploadReq).catch(() => {
            console.error("Temporary video files could not be cleaned");
          });
          res.status(error.statusCode).json({ message: error.publicMessage, code: error.code });
          return;
        }
        await cleanupUploadTempDir(uploadReq).catch(() => {
          console.error("Temporary video files could not be cleaned");
        });
        console.error("Media upload failed");
        res.status(500).json({ message: "Unable to upload files. Please try again.", code: "UPLOAD_FAILED" });
      } finally {
        await cleanupUploadTempDir(uploadReq).catch(() => {
          console.error("Temporary video files could not be cleaned");
        });
      }
    });
}
