import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * STAGING BRANCH ONLY (Kai 07/12 18:32 decision c). Staging Postgres is Neon aws-sa-east-1 and the
 * staging Blob store is gru1, so staging functions run in gru1 (São Paulo). Production Postgres is
 * aws-us-east-1: this file and the vercel.json "regions" key must not reach main without Kai's go.
 */
describe("staging function region", () => {
  it("runs functions in gru1, next to the staging database and Blob store", () => {
    const config = JSON.parse(readFileSync(path.join(process.cwd(), "vercel.json"), "utf8")) as {
      regions?: string[];
      crons?: unknown[];
    };
    expect(config.regions).toEqual(["gru1"]);
    expect(Array.isArray(config.crons) && config.crons.length).toBeTruthy();
  });
});
