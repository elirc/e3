import { createHash, randomBytes, randomUUID } from "node:crypto";

export function id() {
  return randomUUID();
}

export function token(prefix: string) {
  return `${prefix}_${randomBytes(16).toString("hex")}`;
}

export function stableHash(input: string) {
  return createHash("sha256").update(input).digest("hex");
}
