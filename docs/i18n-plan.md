# PT-BR plan

Not implemented. Terms and Privacy in Portuguese will come from Compliance. This note only chooses a path.

## Library

Use `next-intl` with the Next.js 15 App Router. It supports Server Components, `getTranslations` on the server, and a typed message catalog. A hand-rolled dictionary is enough for two locales, and it would be thrown away once the catalog grows. `next-intl` is the smaller long-term fit.

## Routing

Use a locale prefix, not a cookie.

- Default locale `en` at the current paths (`/rules`, `/terms`). No redirect of existing English URLs.
- Portuguese at `/pt/...` (`/pt/rules`, `/pt/terms`).
- `html lang` follows the segment.
- A cookie may remember a preference later. It must not be the only way to reach a locale, because a shared link has to open the same language.

PT vs EN slugs (`/regras` vs `/rules`) stay undecided. Until that decision, Portuguese uses the same English slugs under `/pt`.

## First pages

1. `/terms` and `/privacy`, from Compliance's Portuguese text. Do not translate those two in the app repo before that text arrives.
2. `/sign-up`, `/enter`, and the guardian pages (`/guardian`, accept, delete, manage).
3. `/rules` and `/about`.
4. The rest of the public shell (home, rankings, footer).

Judge, sponsor, and surfer pages are out of this pass.

## Estimate

- Routing, provider, and an empty `pt` catalog: a small change, one PR.
- Shell plus signup, entry, and guardian, once the strings are in: one PR.
- Terms and Privacy: a drop-in of Compliance's text, not a translation job.
- Full public site: a later pass after the slug decision.

No dates. The work is the routing plus the catalogs, not a rewrite of the product.
