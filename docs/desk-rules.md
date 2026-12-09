# Desk rules: open engine, private values

GSR checks every uploaded wave before it goes to judging: a vision reading of sampled stills
(lib/vision.ts), a title decision from that reading (lib/modality.ts), and a picture match against
waves already entered (lib/duplicates.ts, lib/perceptual-hash.ts, lib/wave-match.ts,
lib/video-identity.ts). That engine is open and documented here and in the code.

The values it runs with are **desk anti-fraud rules** and are not in this repository:

| Rule | Where it is applied |
| --- | --- |
| The instructions sent to the vision model with the stills | `lib/vision.ts` (`PROMPT`) |
| The confidence a refusal needs, and the confidence below which a reading never clears a wave | `lib/modality.ts` `judgeTheme` |
| Which checks refuse on their own and which only flag for the desk (complete wave, out of the water, scene change) | `lib/modality.ts` `judgeTheme` |
| The Hamming distances and frame counts that make two clips "the same wave" or "probably the same wave" | `lib/perceptual-hash.ts` `isNearDuplicate`, `lib/wave-match.ts` `matchWave` |

Publishing those would teach how to get a clip past the desk. GSR keeps them in a private repository
and gives them to a deployment through one environment variable, `GSR_DESK_RULES`, set on the Vercel
project. Older versions of these files in this repository's git history show earlier values; they
are not secret history, just no longer the values in use.

## How a deployment gets them

1. `GSR_DESK_RULES` holds the rules as JSON (or `base64:` followed by base64 JSON), in the shape of
   `DeskRules` in `lib/desk-rules.ts`.
2. The build runs `scripts/desk-rules-check.mjs` first. It checks every field and fails the build on a
   bad value. It prints only the source, the rules version and a short SHA-256 fingerprint, never the
   values: `desk rules: private, version …, sha256 …` or `desk rules: neutral defaults`.
3. At run time `lib/desk-rules.ts` reads the variable once. The engine reads `DESK_RULES`.

## Without the variable: neutral defaults

A fork, a local checkout, or CI without `GSR_DESK_RULES` runs `NEUTRAL_DESK_RULES` from
`lib/desk-rules.ts`. They are not GSR's values. They are conservative on purpose:

- no anti-fraud check refuses on its own: complete wave, out of the water and scene change only flag
  for the desk;
- a title refusal needs near-certainty, and anything less waits for a person;
- only very close pictures count as the same wave; a looser match goes to the desk;
- the vision prompt only lists the reply fields `parseObservation` reads.

The app builds and runs the same way with them; more waves simply wait for the desk.

## Tests

The suite never uses GSR's values. `tests/setup-desk-rules.ts` loads made-up rules
(`tests/fixtures/desk-rules.test-values.ts`) through `GSR_DESK_RULES`, the same path a deployment uses,
and the tests read thresholds from there instead of writing numbers. `tests/desk-rules.test.ts` covers
loading, the neutral defaults and the build check.
