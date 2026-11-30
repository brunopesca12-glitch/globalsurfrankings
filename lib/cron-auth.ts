import { timingSafeEqual } from "node:crypto";

/** Constant-time bearer check. Unequal lengths return false and do not throw. */
export function cronAuthorized(authorization: string | null, secret: string | undefined): boolean {
  const key = secret?.trim() ?? "";
  if (!key) return false;
  const header = Buffer.from(authorization?.trim() ?? "");
  const expected = Buffer.from(`Bearer ${key}`);
  if (header.length !== expected.length) return false;
  return timingSafeEqual(header, expected);
}
