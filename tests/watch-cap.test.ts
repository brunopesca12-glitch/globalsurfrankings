import { describe, expect, it } from "vitest";
import {
  rememberWatch,
  watchCookieName,
  watchFloorRemainingMs,
  watchJarFull,
  WATCH_CLIP_CAP,
  WATCH_FLOOR_MS,
  type WatchJar,
} from "@/lib/judge-watch";

const secret = "watch-cap-test-secret";
const judge = "judge-1";
const t0 = Date.parse("2026-12-08T15:00:00.000Z");

/** A browser cookie jar: Max-Age 0 or an empty value deletes. */
function jar(): WatchJar {
  const map = new Map<string, string>();
  return {
    get: (name) => (map.has(name) ? { value: map.get(name)! } : undefined),
    getAll: () => [...map.entries()].map(([name, value]) => ({ name, value })),
    set(name, value, options?: { maxAge?: number }) {
      if (!value || options?.maxAge === 0) map.delete(name);
      else map.set(name, value);
    },
  };
}

// The open ballot's new wave, and the two neighbours of the final pick (their own sealed ballots).
const incoming = { ballotId: "open-1", entryId: "new-wave" };
const above = { ballotId: "sealed-18", entryId: "e18" };
const below = { ballotId: "sealed-19", entryId: "e19" };
const keep = [incoming];

function serve(store: WatchJar, pair: { ballotId: string; entryId: string }, now: number, withKeep = true) {
  rememberWatch(store, { userId: judge, ...pair, secret, now, keep: withKeep ? keep : undefined });
}

describe("40-cookie cap never drops the new wave or the picked neighbours", () => {
  it("accepts the save after more than 40 other clips were played and re-picked", () => {
    const store = jar();
    let now = t0;
    serve(store, incoming, now);
    // The judge first picks 18/19, then re-picks all over a 60-wave list: 60 neighbour serves,
    // each with Range re-requests, then many older ballots' clips too. Far more than 40.
    serve(store, above, (now += 500));
    serve(store, below, (now += 500));
    for (let round = 0; round < 3; round += 1) {
      for (let index = 0; index < 60; index += 1) {
        serve(store, { ballotId: `sealed-x${index}`, entryId: `x${index}` }, (now += 200));
        serve(store, { ballotId: `sealed-x${index}`, entryId: `x${index}` }, (now += 50)); // Range
      }
    }
    expect(store.getAll().length).toBeLessThanOrEqual(WATCH_CLIP_CAP);
    expect(watchJarFull(store)).toBe(true);
    // Final pick: back to 18/19. Their cookies may have been dropped; they are served again now.
    serve(store, above, (now += 300));
    serve(store, below, (now += 300));
    // 45 more plays while waiting: the desktop list browses with ?browse=1, which sets no cookie,
    // and Range re-requests of the panel clips refresh only their own cookies.
    for (let index = 0; index < 45; index += 1) {
      serve(store, index % 2 ? above : below, (now += 100));
    }
    const pairs = [incoming, above, below];
    const names = pairs.map((pair) => watchCookieName(secret, judge, pair.ballotId, pair.entryId));
    for (const name of names) expect(store.get(name)).toBeDefined();
    // The floor is not weakened: 10 s from the latest first serve, never less.
    expect(watchFloorRemainingMs(pairs, store.getAll(), judge, secret, now)).toBeGreaterThan(0);
    expect(watchFloorRemainingMs(pairs, store.getAll(), judge, secret, now + WATCH_FLOOR_MS)).toBe(0);
  });

  it("keeps both neighbours when the jar is full and they are served in turn (no ping-pong)", () => {
    const store = jar();
    let now = t0;
    serve(store, above, now);
    serve(store, below, (now += 10));
    for (let index = 0; index < WATCH_CLIP_CAP + 5; index += 1) {
      serve(store, { ballotId: `old-${index}`, entryId: `o${index}` }, (now += 10));
    }
    serve(store, incoming, (now += 10));
    for (let step = 0; step < 20; step += 1) {
      serve(store, above, (now += 10));
      serve(store, below, (now += 10));
    }
    for (const pair of [incoming, above, below]) {
      expect(store.get(watchCookieName(secret, judge, pair.ballotId, pair.entryId))).toBeDefined();
    }
    expect(store.getAll().length).toBeLessThanOrEqual(WATCH_CLIP_CAP);
  });

  it("without the keep list the new wave would be dropped (why the routes pass it)", () => {
    const store = jar();
    let now = t0;
    serve(store, incoming, now, false);
    for (let index = 0; index < WATCH_CLIP_CAP + 2; index += 1) {
      serve(store, { ballotId: `s-${index}`, entryId: `s${index}` }, (now += 10), false);
    }
    expect(store.get(watchCookieName(secret, judge, incoming.ballotId, incoming.entryId))).toBeUndefined();
    const kept = jar();
    now = t0;
    serve(kept, incoming, now);
    for (let index = 0; index < WATCH_CLIP_CAP + 2; index += 1) {
      serve(kept, { ballotId: `s-${index}`, entryId: `s${index}` }, (now += 10));
    }
    expect(kept.get(watchCookieName(secret, judge, incoming.ballotId, incoming.entryId))).toBeDefined();
  });

  it("a re-serve keeps the first-serve time for the floor, and a forged latest-serve is refused", () => {
    const store = jar();
    serve(store, incoming, t0);
    serve(store, incoming, t0 + 8_000);
    const pairs = [incoming];
    expect(watchFloorRemainingMs(pairs, store.getAll(), judge, secret, t0 + WATCH_FLOOR_MS)).toBe(0);
    const name = watchCookieName(secret, judge, incoming.ballotId, incoming.entryId);
    const value = store.get(name)!.value;
    const [body, sig] = [value.slice(0, value.lastIndexOf(".")), value.slice(value.lastIndexOf(".") + 1)];
    expect(body).toBe(`${t0}~${t0 + 8_000}`);
    const forged = [{ name, value: `${t0 - 60_000}~${t0}.${sig}` }];
    expect(watchFloorRemainingMs(pairs, forged, judge, secret, t0 + WATCH_FLOOR_MS)).toBe(WATCH_FLOOR_MS);
  });
});
