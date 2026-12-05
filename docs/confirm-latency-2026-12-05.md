# Confirm → Saved and welcome → list latency (GD-45 D), staging, 2026-12-05

Measured on a local Postgres 17 with the same migrations, the real `ensureWeeklyQueue`,
`loadRankSession`, `loadJudgeStack` and `placeOnStackResult`, counting every Prisma query
(`$on("query")`). The judge had 2 sealed waves and a 3rd open, with a roster near staging's
(about 40 athletes, 12 entries).

| Step | DB round trips | At 113.7 ms each, if fully sequential |
|---|---|---|
| `/judge/ballot` render: `ensureWeeklyQueue` | 37 (41 when it draws the week) | 4.2 s |
| same render: `loadRankSession` + `loadJudgeStack` | 8 + 4 | 1.4 s |
| Confirm: `placeOnStackResult` (2 neighbours) | 18 (2 are BEGIN and COMMIT) | 2.1 s |
| Saved screen render (full page load after `sealed`) | about 37 + 12 | 5.6 s |

Notes on the table:

- Some reads run in `Promise.all`, so the real figure is lower than the sequential bound.
  `loadJudgeContext` appears twice here but React `cache()` dedupes it inside one request.
- Prisma `include` issues one query per relation (User, CollegeSeat, Athlete = 3 round trips).
- Query execution on staging is not the cost. `EXPLAIN ANALYZE` of the widest read
  (Entry join Theme join Placement, all 26 entries): Execution 2.2 ms, Planning 3.5 ms.
  Staging holds 93 athletes, 26 entries, 630 ballots (about 600 kB in total).
- Region: Vercel functions run in `iad1` (deployment `regions: ["iad1"]`); the Neon project is
  `aws-sa-east-1`, 0.25 CU fixed (min = max), pooler host `c-2.sa-east-1.aws.neon.tech`.
  AWS us-east-1 ↔ sa-east-1 TCP latency p50 is 113.7 ms (cloudping.co, one-week window, 2026-12-05).
- So a Confirm costs about 2 s of pure network, and the page that follows costs 4–6 s more.
  That is 6–8 s before a new TLS and auth handshake on each fresh pool connection
  (about 4 round trips each, 0.45 s), a cold function start, or load on a 0.25 CU compute.
  The Trainee saw 12–30 s with several sessions in parallel; this analysis explains the first
  6–8 s and not the rest. Vercel runtime logs carry no durations and the box has no database
  egress, so the rest could not be measured here.

## What the PR changes

Nothing about the queries. It makes the wait honest: Confirm turns into "Saving…" at once, the
slot and Cancel buttons are disabled, the form is `aria-busy`, and the status line pulses until
the saved screen loads.

## Proposed, not done

1. Put compute and database in the same region. Either move Neon to `aws-us-east-1`, or pin the
   functions to `gru1` (`"regions": ["gru1"]` in `vercel.json`). Each round trip drops from
   about 114 ms to 1–2 ms, so the 6–8 s above becomes well under 1 s. Waits until after deploy 2.
2. Cut round trips: Prisma `relationLoadStrategy: "join"` on the `include` reads, and reuse one
   `loadJudgeContext` and one hold-state load per request.
3. In `placeOnStackResult`, replace the sequential per-row `update` loop with one statement
   (saves about N × 114 ms for N stack rows).
4. Stop reading every athlete and every entry of the season for each render in
   `loadJudgeContext` (`lib/judge-context.ts:39-54`).
