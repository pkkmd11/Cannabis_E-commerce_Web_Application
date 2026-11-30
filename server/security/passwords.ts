import bcrypt from "bcrypt";
import { createHash } from "node:crypto";

// Bcrypt truncates inputs after 72 bytes. Versioned prehashing lets NEW passwords
// honor the full 128-character policy without changing any legacy credential.
const PREFIX = "bcrypt-sha256:";
function digest(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("base64");
}
export function verifyPassword(password: string, stored: string): Promise<boolean> {
  return stored.startsWith(PREFIX)
    ? bcrypt.compare(digest(password), stored.slice(PREFIX.length))
    : bcrypt.compare(password, stored);
}
export async function hashNewPassword(password: string): Promise<string> {
  return PREFIX + await bcrypt.hash(digest(password), 10);
}
