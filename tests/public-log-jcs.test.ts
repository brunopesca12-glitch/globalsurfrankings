import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { canonicalize, CanonicalJsonError } from "@/lib/public-log/jcs";
import { canonicalSha256 } from "@/lib/public-log/hash";

describe("RFC 8785 canonical JSON (Pacote nº 4 instr. 2)", () => {
  it("sorts members by UTF-16 code units and drops whitespace (RFC 8785 §3.2.3 example)", () => {
    const input = {
      "\u20ac": "Euro Sign",
      "\r": "Carriage Return",
      "\ufb33": "Hebrew Letter Dalet With Dagesh",
      "1": "One",
      "\ud83d\ude00": "Emoji: Grinning Face",
      "\u0080": "Control",
      "\u00f6": "Latin Small Letter O With Diaeresis",
    };
    expect(canonicalize(input)).toBe(
      '{"\\r":"Carriage Return","1":"One","\u0080":"Control","\u00f6":"Latin Small Letter O With Diaeresis","\u20ac":"Euro Sign","\ud83d\ude00":"Emoji: Grinning Face","\ufb33":"Hebrew Letter Dalet With Dagesh"}',
    );
  });

  it("serializes numbers as ECMAScript does and refuses non-finite and undefined", () => {
    expect(canonicalize({ b: [1e21, 0.000001, -0, 10], a: { z: null, y: true } })).toBe('{"a":{"y":true,"z":null},"b":[1e+21,0.000001,0,10]}');
    expect(() => canonicalize({ a: Number.NaN })).toThrow(CanonicalJsonError);
    expect(() => canonicalize({ a: undefined })).toThrow(CanonicalJsonError);
    expect(() => canonicalize({ a: 1.5 }, { integersOnly: true })).toThrow(CanonicalJsonError);
  });

  it("hashes the canonical text with SHA-256, independent of member order", () => {
    const left = canonicalSha256({ b: 2, a: [1, "x"] });
    const right = canonicalSha256({ a: [1, "x"], b: 2 });
    expect(left).toBe(right);
    expect(left).toBe(createHash("sha256").update('{"a":[1,"x"],"b":2}').digest("hex"));
  });
});
