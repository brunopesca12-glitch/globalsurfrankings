# QA harness

This is for preview and local databases. It is refused when `VERCEL_ENV` is `production`. Do not print or commit the demo password. `SEED_DEMO_PASSWORD` is the same secret the other seeded accounts use.

## Ages

Seed does not create a 12-year-old account. Under 13 is refused at signup and nothing is stored. To see that block, open the register form and enter a birth date that is under 13 on the São Paulo calendar (`America/Sao_Paulo`). `decideSignup` in `lib/age.ts` returns the under-13 error, and `register` in `app/actions/auth.ts` sets the `gsr-underage` cookie for one hour. Clear that cookie to try again. A 12-year-old birth date, relative to today, is `birthIsoForAge(12, saoPauloToday())`.

Two fictional accounts are seeded, both at `@gsr.surf`. Their ages are computed with `birthIsoForAge` against `saoPauloToday()`, so they stay 15 and 17 as the clock moves.

| Email | Age | State |
| --- | --- | --- |
| `qa.pending@gsr.surf` | 15 | `PENDING_GUARDIAN`. Nickname Reef. No athlete row and no consent row. Guardian `qa.guardian@gsr.surf`. |
| `qa.accepted@gsr.surf` | 17 | `ACTIVE`. Nickname Lina, slug `qa-accepted`. `signedUpMinor` is true and `publicOptIn` is false. One `GuardianConsent` row. |

The pending account has unused tokens. They are not passwords.

| Purpose | Token | Path |
| --- | --- | --- |
| Accept | `qa-pending-accept` | `/guardian/accept?token=qa-pending-accept` |
| Delete | `qa-pending-delete` | `/guardian/delete?token=qa-pending-delete` |
| Manage (pending) | `qa-pending-manage` | `/guardian/manage?token=qa-pending-manage` |
| Manage (accepted) | `qa-accepted-manage` | `/guardian/manage?token=qa-accepted-manage` |

Accept lasts 7 days from seed time, delete lasts 365 days, and manage lasts as long as the consent record.

## Clock

`GSR_TEST_NOW` is an ISO timestamp. `appNow` in `lib/qa-clock.ts` returns it outside production, and age checks use it through `saoPauloToday`. If `VERCEL_ENV` is `production` and the variable is set, `appNow` throws. An empty value in production is the real clock.

The desk date-of-birth form still runs the age plan. The QA override does not. On preview and local, an admin sees "QA clock" on `/admin/privacy`. It calls `qaOverrideBirthDate`, which throws in production before it writes. The same bypass from a shell:

```
npx tsx scripts/qa-dob.ts qa.accepted@gsr.surf 2014-01-01
```

That script also throws in production. Use it to put an existing account under 13, or onto an 18th birthday, without creating an under-13 signup.

## What a guardian who does not accept leaves behind

There is no decline button. `/guardian/accept` only posts acceptance. If the guardian does nothing, the account stays `PENDING_GUARDIAN` with the email, password hash, date of birth, nickname, guardian email, and unused tokens. There is no `GuardianConsent` row, no athlete, and no video. The daily job in `app/api/cron/compliance/route.ts` erases a pending account once every unused accept token is expired, through `eraseAccount` in `lib/erasure.ts`. That deletes the user and the rows that cascade with it. The delete link in the same email calls `eraseAccount` as well. After a guardian has accepted, `/guardian/manage` can revoke (the account goes back to waiting and the videos are removed) or delete.
