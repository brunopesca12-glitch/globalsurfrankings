/**
 * RFC 8785 JSON Canonicalization Scheme (JCS).
 *
 * - Object members sorted by their names as arrays of UTF-16 code units (RFC 8785 §3.2.3).
 * - No whitespace. Strings escaped as ECMAScript JSON.stringify does (RFC 8785 §3.2.2.2).
 * - Numbers serialized as ECMAScript Number.prototype.toString (RFC 8785 §3.2.2.3).
 *   Non-finite numbers are refused. The public log stores integers only (Pacote nº 4, instr. 5:
 *   "números inteiros ou ponto fixo"), so `canonicalize` is also strict about that when asked.
 * - `undefined` members are refused instead of silently dropped, so a typo cannot change a hash.
 */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export class CanonicalJsonError extends Error {}

function compareUtf16(a: string, b: string): number {
  // JavaScript string comparison is by UTF-16 code units, which is what RFC 8785 requires.
  return a < b ? -1 : a > b ? 1 : 0;
}

function serialize(value: unknown, path: string, integersOnly: boolean): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) throw new CanonicalJsonError(`non-finite number at ${path}`);
      if (integersOnly && !Number.isSafeInteger(value)) throw new CanonicalJsonError(`non-integer number at ${path}`);
      return JSON.stringify(value);
    case "string":
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) {
        return `[${value.map((item, index) => serialize(item, `${path}[${index}]`, integersOnly)).join(",")}]`;
      }
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) {
        throw new CanonicalJsonError(`not a plain object at ${path}`);
      }
      const record = value as Record<string, unknown>;
      const keys = Object.keys(record).sort(compareUtf16);
      const parts: string[] = [];
      for (const key of keys) {
        const member = record[key];
        if (member === undefined) throw new CanonicalJsonError(`undefined member at ${path}.${key}`);
        parts.push(`${JSON.stringify(key)}:${serialize(member, `${path}.${key}`, integersOnly)}`);
      }
      return `{${parts.join(",")}}`;
    }
    default:
      throw new CanonicalJsonError(`unsupported ${typeof value} at ${path}`);
  }
}

/** RFC 8785 canonical text of `value`. */
export function canonicalize(value: unknown, options: { integersOnly?: boolean } = {}): string {
  return serialize(value, "$", options.integersOnly ?? false);
}
