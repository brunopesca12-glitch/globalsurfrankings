import { createHash } from "node:crypto";
import { canonicalize } from "@/lib/public-log/jcs";

export function sha256HexOf(data: string | Uint8Array): string {
  const hash = createHash("sha256");
  if (typeof data === "string") hash.update(data, "utf8");
  else hash.update(data);
  return hash.digest("hex");
}

/** SHA-256 of the RFC 8785 canonical text, lower-case hex. */
export function canonicalSha256(value: unknown): string {
  return sha256HexOf(canonicalize(value, { integersOnly: true }));
}
