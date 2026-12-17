import { createHash, randomBytes } from "node:crypto";

export function createId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

/** SHA-256 hex digest used to store invite, calendar, and check-in tokens. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Mints a random token and its stored hash. */
export function issueToken(token = randomBytes(24).toString("hex")) {
  return { token, hash: hashToken(token) };
}
