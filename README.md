# Global Surf Rankings

MVP v0.1 of the athlete and ranking product described in the Founding Edition white paper (v10.1, 6 October 2026). The circuit is asynchronous: an athlete enters one wave per week in each modality, the wave receives an ordinal place inside that modality, and those places mint season points. The public competition rules are `/rules`. The white paper PDF is not published.

The interface is in English. The site publishes payment orders from the rules. Nothing is charged, nothing is held, and nothing is paid through the platform.

Domains: gsr.surf and globalsurfrankings.com. The public site does not print a personal founder credit.

## Stack

Next.js App Router, TypeScript, Tailwind, PostgreSQL, Prisma, Auth.js (credentials). Docker Compose runs the database.

## Run

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Tests, without a database:

```bash
npm test
```

`npm run db:seed` wipes users, entries and the season, then loads the 2027 demo. Set `SEED_DEMO_PASSWORD` before seeding. Demo credentials are provided privately; never commit passwords.

| Account | Who |
| --- | --- |
| joao.vasques@gsr.surf | Open athlete, 4th on the Tube board, hashtags `ipanema` and `pipeline` |
| pedro.lima@gsr.surf | Same board. A new entry is refused until this week's judging queue is sealed |
| desk@gsr.surf | Admin desk. The house has no athlete profile and does not compete |

Open http://localhost:3000. Landing, the video gallery (`/waves`), the calendar, the Tube world board (`/board/tube`), and hashboards (`/hashboards`) are public. Sign in to open a profile and submit a wave.

The home hero draws a gradient and a wave until a real clip is added. Put the file at `public/hero/hero.mp4` and a still at `public/hero/hero.jpg`, then rebuild. The video plays muted, inline, and on a loop. `prefers-reduced-motion` shows only the still.

## Production (Vercel)

The production build script is `prisma generate && node scripts/migrate-if-safe.mjs && next build`. `postinstall` also runs `prisma generate`. A Production deploy (`VERCEL_ENV=production`) applies committed migrations to `DATABASE_URL` before `next build`. A Preview deploy does not migrate `DATABASE_URL`. It migrates only when `PREVIEW_DATABASE_URL` is set, different from `DATABASE_URL`, and not the `database.invalid` placeholder. `DATABASE_URL` must already be set in the Vercel Production environment (Neon). It is not stored in this repo. The Preview environment needs its own `DATABASE_URL` (a separate Neon branch). Sharing the production URL with Preview lets preview code read and write production even when migrate is skipped.

Seed does not run on deploy, and it refuses to run when `NODE_ENV` or `VERCEL_ENV` is production. `npm run db:seed` runs only when the database host is exactly `localhost`, `127.0.0.1`, or `::1`, or when the URL host itself is a filesystem path (a unix socket, for example `postgresql://%2Fvar%2Frun%2Fpostgresql/dbname`). A `host` query parameter is refused even when the value is a socket path. A remote host is allowed only when `GSR_SEED_ALLOWED_HOSTS` names it and `VERCEL_ENV` is set to a value other than `production`. That variable is empty by default. It is a comma-separated list of hostnames only: no port, no user, no path, and no wildcard. Do not put the production database in it. A query parameter that changes the connection target (`host`, `hostaddr`, or `service`) is refused. The same guard covers `db:reset` and the other scripts that write.

A tunnel that listens on localhost and forwards to Neon or to production looks local to this guard, because the guard only reads the URL. Do not open a tunnel to the production database when running these scripts.

`npm run db:seed` deletes users, entries, and the season, then loads the 2027 demo. Set `SEED_DEMO_PASSWORD` before seeding. Demo credentials are provided privately; never commit passwords.

`SEED_DEMO_PASSWORD` is required by `prisma/seed.ts`, `prisma/demo-judges.ts`, and `prisma/demo-experience.ts`. There is no default. Demo credentials are provided privately; never commit passwords.

Judge accounts are a separate insert-only script. It never deletes and never updates an existing user. Run it only when you want those five logins in a database that already has Season One:

```bash
npm run db:demo-judges
```

| Email | College |
| --- | --- |
| chamber@gsr.surf | Chamber of Champions, seated by the script |
| ranked@gsr.surf | The Ranked, seated by the script |
| athletes@gsr.surf | Athletes' College, from an unplaced entry |
| upper@gsr.surf | Upper Chamber, placed on an empty edition |
| public@gsr.surf | The Public |

A second insert-only script adds the judge-experience accounts. It never deletes.

```bash
npm run db:demo-experience
```

| Email | College |
| --- | --- |
| legend@gsr.surf | Chamber of Champions, by override and seat |
| gallery@gsr.surf | The Public, a verified athlete with no entry |
| chamber.guest@gsr.surf | Chamber of Champions on production, created from a desk invite. Joao Vasques (joao.vasques@gsr.surf) sits in the Upper Chamber. Demo credentials are provided privately; never commit passwords. |

Demo credentials are provided privately; never commit passwords. That includes joao.vasques@gsr.surf and desk@gsr.surf. The password is not printed on the sign-in page. On production, a Chamber judge can also be created from the desk with an invite link, without running a script.

Set `SITE_GATE_USER` and `SITE_GATE_PASSWORD` on Vercel to require HTTP Basic Auth before any page (the user defaults to `gsr`). Remove `SITE_GATE_PASSWORD` to disable the gate. The password is not stored in this repo. Athlete sign-in still happens after the gate.

Weekly boards drop every Monday at 12:00 UTC. Vercel Cron is UTC, so `/api/cron/monday-verdict` is scheduled `0 12 * * 1`. Set `CRON_SECRET` in the Vercel project. Vercel sends it as `Authorization: Bearer`. If the secret is missing the route returns 401 and does not publish. The desk button remains a manual rerun. Submissions close Friday 23:59 UTC and judging closes Sunday 23:59 UTC.

Password reset uses Resend (`RESEND_API_KEY`, from `GSR <no-reply@gsr.surf>`). If the key is missing, the forgot-password page says so and does not crash. Add the domain in Resend and publish the DKIM, SPF, and DMARC records it shows. With the key set, password reset is the only email the app sends. Verdict letters, guardian emails, privacy-request emails, and review emails stay off unless `GSR_EMAIL_SCOPE` is exactly `all`. A missing value, or any other value, leaves them off. A blocked send does not call Resend and does not tell the person an email went out.

Monday’s verdict runs from Vercel Cron at 12:00 UTC (`0 12 * * 1`) on `/api/cron/monday-verdict`. Set `CRON_SECRET` in the Vercel project. Vercel sends it as `Authorization: Bearer`. If the secret is missing the route returns 401 and does not publish. If `RESEND_API_KEY` is missing, or `GSR_EMAIL_SCOPE` is not exactly `all`, the verdict still publishes and the results email is skipped. The desk button remains a manual rerun. The reveal page is `/verdict`.

Preseason 2026 is 1 Dec 2026 through 31 Dec 2026. Its points do not count toward Season One, which runs 1 Jan 2027 through 31 Oct 2027. New entries in that window are filed on the preseason. `GSR_PRESEASON_ENABLED` is off unless it is exactly `true`. Missing, blank, or any other value leaves December entry unchanged: anyone who can enter today still can. When it is `true`, only emails listed in `GSR_PRESEASON_INVITES` (comma-separated, spaces ignored, case ignored) can submit a wave in December. An empty list means nobody can submit. Outside December the list is not consulted. Entries ask for the original video file only. A capture date outside the season is refused. A file with no capture date is accepted into judging with an ethics alert, on the athlete's current-season attestation. Keyframes are kept for the desk. A judge can report “Seen this wave before”; the desk can ban that account in one click.

The calibration key is at `/admin/calibration`. The desk and accounts marked as pros vote. Two agreeing votes lock a pair. About one card in four of the judge deck is one of those pairs.

A wave is ranked on Monday only after `GSR_VERDICT_QUORUM` calibrated judges qualified for its title have sealed a place. The default is 3. Short of that, the wave is not ranked and rolls to the next Monday. Once that panel has judged, the place is final. It is not appealed, re-queued, or replaced. The receipt says so. The public receipt is `/waves/[id]/receipt`. Vote hashes and the weekly Merkle root are checked at `/verify` and with `npx tsx scripts/verify-receipt.ts`. `GSR_RECEIPT_HMAC_SECRET` is a server-only secret for the per-wave judge codes. It is required in production. If it is missing there, code generation fails closed. It is not sent to the browser, logged, or printed on the receipt. The weekly root has an empty `chainTx` column for a later on-chain anchor. Nothing is written on a chain now.

Demo cleanup is `npm run db:remove-demo`. It refuses to run without `--dry-run` or `--apply`. Tube/barrel and Big Surf demo rows are kept. Take a backup before `--apply`. Do not point it at a database you have not backed up.

## Submission checks

An entry stores a required declaration that the athlete is the surfer riding the wave, holds the rights to the footage, and that the wave was ridden during the current season. The original file is hashed (SHA-256 of the uploaded bytes) and the remuxed public file is hashed the same way. Sampled frames get a perceptual hash, so an exact copy or a re-saved, trimmed, or cropped copy of a wave already in GSR is refused, including the same file entered in a second modality. Both hashes stay on the entry after the private original is deleted. Frames are also sent to a vision model, which checks the clip against the chosen modality. A clear miss is refused. An unsure read, a link we cannot open (YouTube, Vimeo), or a missing vision key is accepted and marked pending review at `/my-waves` and `/admin/review`. Signed-in surfers and judges can report that a wave is not from the current season. The desk clears it or removes it there. There is no automatic social-network search.

A direct key is used first: `OPENAI_API_KEY`, `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`), or `ANTHROPIC_API_KEY`. Optional model names: `OPENAI_VISION_MODEL`, `GEMINI_VISION_MODEL`, `ANTHROPIC_VISION_MODEL`. If none of those keys is set, the title check uses the Vercel AI Gateway (`google/gemini-2.5-flash`, override with `AI_GATEWAY_MODEL`). On Vercel that signs in with `VERCEL_OIDC_TOKEN`. Locally set `AI_GATEWAY_API_KEY`. A gateway error accepts the wave and marks it pending review. Frame sampling uses the `ffmpeg-static` binary. `BLOB_READ_WRITE_TOKEN` lets a phone video upload directly on Vercel. Do not run `db:seed` again on a database that already has real accounts. The validation migration only adds columns and tables.

## What the seed contains

Season vintage 2027, Season One, 1 Jan 2027 → 31 Oct 2027, champions named after 31 October 2027. From 1 Nov 2027 every season runs 1 November through 31 October. Seventeen modalities: 13 Ocean and 4 Pool. Global Surfer of the Year is the sum of every modality's season points, each multiplied by its weight (×1, ×1.25 or ×0.75). Sub-rankings are Spot (waves at one place) or Crew (members ranked by Global Surfer of the Year). Featured on the home page updates every Monday at 12:00 UTC from the last closed week: famous Spots with at least 5 waves that week come first, remaining Spot slots go to the Spots with the most waves, and the two Crews with the most waves follow. A sub-ranking with 0 waves that week is never Featured. A season ranking is the sum of an athlete's best ten weekly scores in that modality and division. A weekly score does not add results from another modality.

One filled board: Tube, Open, Men, places 1–8. A few other entries sit unplaced. Those rows are board fixtures. They have no judges, and `verifiedAt` stays empty, so the site does not call them a final verdict or a verified athlete. Entry is free. `GSR_POOL_FEE_CENTS` stays off. Do not enable it. Constitution Art. 8.

## Rules encoded here

Constitutional constants live in `lib/constitution.ts`.

- Entry is free. One wave per week in each modality, no banking. Each Pool modality uses the same cap. The competition week is UTC (`weekKey` in `lib/iso-week.ts`). The board drop is Monday 12:00 UTC.
- `GSR_POOL_FEE_CENTS` stays off. Do not enable it. COMPLIANCE: must not be enabled in production without prior written OK from GSR Compliance (conflicts with Constitution Art. 8, free entry; changes legal classification).
- `GSR_PRIZE_MONEY` defaults off. Unset or off keeps every prize-money figure blank. Turning it on does not publish payment orders. COMPLIANCE: Must only be enabled in production with prior written Compliance approval. Prerequisites: a Brazilian LTDA with CNPJ, a contracted escrow or payment split, and final Terms published.
- `GSR_PAYOUTS_ENABLED` defaults off. Payment orders are not built or published unless it is on. `GSR_PRIZE_MONEY=on` does not open them. The order builder still divides a later file by Season One's 43 Mondays. COMPLIANCE: Must only be enabled in production with prior written Compliance approval. Prerequisites: a Brazilian LTDA with CNPJ, a contracted escrow or payment split, and final Terms published.
- The order builder does not load a dollar total. `/purse` is omitted from the nav, the footer, and the sitemap, and the page asks not to be indexed.
- Division shares: pro-rata to each division's field; until a field exists the four divisions are weighted equally (25% each).
- Paid places are the top 20% of an edition (`floor(0.2 × S)`, at least the winner). On a large field the podium six take 80% of the table on the curve 35 / 20 / 14 / 12 / 10 / 9, which is 28 / 16 / 11.2 / 9.6 / 8 / 7.2% of the table. Places 7 through the cutoff split the other 20% equally, and none is paid more than sixth; a short tail returns the excess to the podium. Six or fewer paid places receive the whole table on that curve. That law stays in the order builder. The Season One purse page does not show it. The white paper rounds a few of those cents to the dollar. The printed champion campaign in Annex B.2 is shown beside the law, labeled as printed.
- Event points (Constitution Art. 19) are a fixed table, not scaled by field size. 1st through 22nd score 1000 / 571 / 393 / 321 / 250 / 179 / 125 / 89 / 64 / 43 / 37 / 32 / 27 / 23 / 20 / 17 / 15 / 13 / 11 / 9 / 8 / 7. From 23rd onward each wave scores 5. The 20% field cutoff does not apply to weekly points; it remains the prize rule in Art. 29. Art. 19's worked example is a field of 400: 11th scores 37, 22nd scores 7, and 23rd through 400th score 5. A weekly score is that modality's points for the ISO week. The season ranking for a modality is the sum of its best ten weekly scores (Constitution Art. 20). Monday's verdict is inserted on that modality's board. Points stay provisional until the season closes.
- Ordinal placement is binary insertion (index 0 is best). A judge's ballot is sealed. Each college's public place is the median of its ballots, and the college abstains below three. The wave's place is the median of the colleges that voted; an even split resolves toward the Chamber of Champions. The desk runs that Monday verdict. It does not type a place.
- One person sits in one college: a desk override, then Chamber, then Ranked, then the Upper Chamber (top 10 of a category ranking), then Athletes (anyone who entered that season), then the Public. A verified athlete with no higher claim is the Public. The desk, and an account with no athlete profile, do not judge unless invited. The rules live in `lib/eligibility.ts`. A judge never draws their own wave, or a wave in the same modality and the same division they entered this season. A club and a hashtag do not add a block. The ballot does not show the athlete.
- An entry is refused while this ISO week's ballot queue is still open. Monday holds a wave when the week it was entered still has open ballots, so the new week does not pull last week's wave back out. The queue is at most 8 ballots (the paper's "about fifteen minutes"). The old duty checkbox is unused. Waves judged in the same week are compared with the board already published, not with each other.
- No per-ballot dollar cap is loaded. A judge sees their own mean deviation after Monday, and an eye score built from that deviation plus calibration accuracy. Upper Chamber membership is the top 10, not the paper's accuracy-promotion ladder. The eye score does not mint season points.
- Hashboards filter a world board by hashtag and renumber. They do not judge or pay.
- Verification is Verified or Verified Pro. Pro is a checkbox with no credential check. Tiers gate nothing at the door. Age bands are exclusive.

Season One is 1 Jan 2027 → 31 Oct 2027. Themes close on their finale date. A video file whose capture date falls outside the season it is entered in is refused. A file with no capture date is kept and enters judging with an ethics alert, on the athlete's current-season attestation. Division age is age on 31 October 2027. An account still has to be 18 on the day it is created.

## Routes

- `/` world rankings. A visitor with no account first inserts a wave into a list of three and sees the counter
- `/about` the circuit thesis
- `/rules` the public competition rules. The PDF is not served.
- `/waves` verdicted waves only; `/waves/[id]` plays one. Unjudged waves stay off this page
- `/calendar` the seven Season One titles
- `/board/best-tube` demo world board; other event slugs work the same way
- `/escrow` no published payment orders in Season One. `/api/payment-orders` returns an empty unpublished body while `GSR_PAYOUTS_ENABLED` is off.
- `/ranking` rankings for every division in each of the seventeen modalities
- `/purse` is not linked and asks not to be indexed.
- `/hashboards` an athlete's hashtag rankings; `/hashboards/[tag]` is one tag. `/t/[tag]` redirects there
- `/sign-up`, `/sign-in`, `/profile`, `/enter`, `/my-waves`
- `/athlete/[slug]` public placements
- `/judge` the first screen after sign-in: it opens `/judge/ballot`, where one new wave is inserted into the judge's own list. `/judge/history` your places
- `/lineup` The Lineup, verdicted waves only, with a Shaka and follow. A friend’s wave from this week stays locked until Monday
- `/eye` eye score, level, streaks, badges. Season points still come only from Monday
- `/verdict` the Monday drop
- `/waves/[id]/share` a 9:16 story card for a verdicted wave. `/waves/[id]/card` is the image
- `/invite/[token]` personal invite into a college
- `/admin/judge` seat the Chamber and the Ranked, override a college, mint an invite, and rerun Monday’s verdict
- `/admin/calibration` the pros’ answer key
- `/admin/review` waves waiting for a person, stored keyframes, and reports. One click bans the surfer

## Tests

`npm test` covers the ticket split, purse rails, founding-book totals, points curve, payout shares at every depth through 200 places, payment-order hashes, binary insertion, college median, hashtag renumbering, category bands, the seventeen-modality catalogue, one wave per modality per ISO week, the content-hash block, and the judging-duty gate.

## License

The source code is licensed under the GNU Affero General Public License v3.0 only (SPDX `AGPL-3.0-only`). Copyright (C) 2026 Bruno Amaral De Oliveira E Silva. The full license is in [LICENSE](LICENSE).

The names "GSR"™ and "Global Surf Rankings"™, and the GSR™ logos, are trademarks subject to a pending registration application at INPI (process no. 944920403). They are not covered by the AGPL license. See [TRADEMARK.md](TRADEMARK.md).

## Not in v0.1

Pix, cards, KYC, transcoding, a ride-date field, public accuracy boards, the Golden Eye, accuracy promotion into the Upper Chamber, the media house, sponsor checkout, patron tools, WhatsApp, and any balance the application increments. Video files can be uploaded and are checked for duplicates and title fit. A submission declaration is required: the athlete is the surfer, holds the rights to the footage, and the wave was ridden during the current season. Social networks are not searched automatically. No money moves through the platform. `/rules` states the published competition rules, including the fields the entry form does not collect yet.
