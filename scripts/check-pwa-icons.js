import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = path.join(projectRoot, "client", "public");
const manifestPath = path.join(publicRoot, "site.webmanifest");
const htmlPath = path.join(projectRoot, "client", "index.html");
const appleTouchIconPath = "/icons/icon-180.png";
const requiredIcons = [
  { path: "/icons/icon-180.png", size: 180 },
  { path: "/icons/icon-192.png", size: 192 },
  { path: "/icons/icon-512.png", size: 512 },
];
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const errors = [];

function addError(message) {
  errors.push(message);
}

function readPngDimensions(buffer, displayPath) {
  if (
    buffer.length < 24 ||
    !buffer.subarray(0, pngSignature.length).equals(pngSignature) ||
    buffer.toString("ascii", 12, 16) !== "IHDR"
  ) {
    addError(`${displayPath} is not a valid PNG image.`);
    return null;
  }

  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function resolveIconPath(src) {
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) {
    throw new Error(`icon src must be a same-origin path beginning with "/": ${String(src)}`);
  }

  const rawPath = src.split(/[?#]/, 1)[0];
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    throw new Error(`icon src contains invalid URL encoding: ${src}`);
  }
  if (
    decodedPath.includes("\\") ||
    decodedPath.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(`icon src must not contain path traversal segments: ${src}`);
  }

  const url = new URL(src, "https://pwa-icon-check.invalid");
  const resolvedPath = decodeURIComponent(url.pathname);
  const filePath = path.resolve(publicRoot, `.${resolvedPath}`);
  if (filePath !== publicRoot && !filePath.startsWith(`${publicRoot}${path.sep}`)) {
    throw new Error(`icon src points outside the public directory: ${src}`);
  }
  return filePath;
}

function getAttributes(tag) {
  const attributes = new Map();
  const attributePattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;

  while ((match = attributePattern.exec(tag)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attributes.set(name, value);
  }

  return attributes;
}

async function checkAppleTouchIcon() {
  let html;
  try {
    html = await readFile(htmlPath, "utf8");
  } catch (error) {
    addError(`Could not read client/index.html: ${error.message}`);
    return;
  }

  const links = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map(([tag]) => getAttributes(tag))
    .filter((attributes) =>
      (attributes.get("rel") ?? "").toLowerCase().split(/\s+/).includes("apple-touch-icon"),
    );

  if (links.length !== 1) {
    addError(`client/index.html must declare exactly one apple-touch-icon link; found ${links.length}.`);
  }

  for (const [index, attributes] of links.entries()) {
    const label = `Apple touch icon link ${index + 1}`;
    if (attributes.get("sizes") !== "180x180") {
      addError(`${label} must declare sizes "180x180"; found ${String(attributes.get("sizes"))}.`);
    }

    const href = attributes.get("href");
    let filePath;
    try {
      filePath = resolveIconPath(href);
    } catch (error) {
      addError(`${label}: ${error.message}`);
      continue;
    }

    if (filePath !== path.join(publicRoot, appleTouchIconPath.slice(1))) {
      addError(`${label} must reference ${appleTouchIconPath}; found ${href}.`);
      continue;
    }

    let buffer;
    try {
      buffer = await readFile(filePath);
    } catch {
      addError(`${label} file does not exist: ${href}`);
      continue;
    }

    const dimensions = readPngDimensions(buffer, href);
    if (
      dimensions &&
      (dimensions.width !== 180 || dimensions.height !== 180)
    ) {
      addError(
        `${label} image must be 180x180; found ${dimensions.width}x${dimensions.height}.`,
      );
    }
  }
}

async function checkIcon(icon, label) {
  if (!icon || typeof icon !== "object" || Array.isArray(icon)) {
    addError(`${label} must be an object.`);
    return;
  }

  if (icon.type !== "image/png") {
    addError(`${label} must declare type "image/png"; found ${String(icon.type)}.`);
  }

  let filePath;
  try {
    filePath = resolveIconPath(icon.src);
  } catch (error) {
    addError(`${label}: ${error.message}`);
    return;
  }

  let buffer;
  try {
    buffer = await readFile(filePath);
  } catch {
    addError(`${label} file does not exist: ${icon.src}`);
    return;
  }

  const dimensions = readPngDimensions(buffer, icon.src);
  if (!dimensions) return;

  const actualSize = `${dimensions.width}x${dimensions.height}`;
  if (icon.sizes !== actualSize) {
    addError(`${label} declares sizes "${String(icon.sizes)}" but the image is ${actualSize}.`);
  }
}

async function main() {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    addError(`Could not parse client/public/site.webmanifest: ${error.message}`);
  }

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    addError("The manifest must contain a JSON object.");
  } else {
    if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
      addError("The manifest must declare at least one icon.");
    } else {
      await Promise.all(manifest.icons.map((icon, index) => checkIcon(icon, `Manifest icon ${index + 1}`)));
    }
  }

  for (const requiredIcon of requiredIcons) {
    let buffer;
    try {
      buffer = await readFile(resolveIconPath(requiredIcon.path));
    } catch {
      addError(`Required ${requiredIcon.size}px icon is missing: ${requiredIcon.path}`);
      continue;
    }

    const dimensions = readPngDimensions(buffer, requiredIcon.path);
    if (
      dimensions &&
      (dimensions.width !== requiredIcon.size || dimensions.height !== requiredIcon.size)
    ) {
      addError(
        `${requiredIcon.path} must be ${requiredIcon.size}x${requiredIcon.size}; ` +
          `found ${dimensions.width}x${dimensions.height}.`,
      );
    }
  }

  await checkAppleTouchIcon();

  if (errors.length > 0) {
    console.error("PWA icon check failed:");
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    "PWA manifest, Apple touch icon metadata, and required 180px, 192px, and 512px PNG icons are valid.",
  );
}

await main();
