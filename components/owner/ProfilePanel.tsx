import Link from "next/link";
import { optInPublicProfile } from "@/app/actions/profile";
import { PrivacyRequestForm } from "@/components/PrivacyRequestForm";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { getSeasonRankings, pointsForAthlete } from "@/lib/data";
import { ProfileForm } from "@/components/Forms";
import { PasskeyButtons } from "@/components/AccessButtons";
import { profileAsks } from "@/lib/profile-asks";
import type { OwnerAthlete, OwnerSession } from "@/components/owner/WavesPanel";
import { formatPoints, sexLabel, verificationBadge } from "@/lib/format";
import { walletFieldEnabled } from "@/lib/wallet";
import { athleteAccess } from "@/lib/minor-privacy";
import { prisma } from "@/lib/db";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { SEASON_POINTS_NOTE, SEASON_POINTS_NOTE_PT } from "@/lib/season-rank";
import { copy } from "@/lib/i18n";
import { countryName } from "@/lib/countries";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { SUBMIT_MY_WAVE, hasEntryThisWeek, judgingCreditsForUser, judgingDutyLine } from "@/lib/entry-hold";
import { creditLine } from "@/lib/judging-credits";
import { appNow } from "@/lib/qa-clock";
import { displayNameChangeAllowed, displayNameLockedNotice, displayNameUnlockAt } from "@/lib/display-name";

export type OwnerAccount = {
  accountStatus: Parameters<typeof athleteAccess>[0]["accountStatus"];
  birthDate: Date | null;
  role: string;
  signedUpMinor: boolean;
  publicOptIn: boolean;
};

/**
 * The owner's profile panel, moved from /profile into /athlete/<slug> (Bruno 09/12 10:25): edit form,
 * judging duty, credits, wallet, "Your data" and defense. Only the signed-in owner gets it.
 */
export async function ProfilePanel({
  locale,
  session,
  account,
  athlete,
}: {
  locale: Locale;
  session: OwnerSession;
  account: OwnerAccount;
  athlete: OwnerAthlete;
}) {
  const t = copy(locale);
  const asOf = parseDateOnly(SEASON_ONE.ageAsOf)!;
  const category = categoryFor(athlete.birthDate, asOf);
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });
  const queue = await ensureWeeklyQueue(session.user.id);
  const credits = await judgingCreditsForUser(prisma, session.user.id, appNow());
  const points = pointsForAthlete(await getSeasonRankings(), athlete.id);
  const badge = verificationBadge({ tier: athlete.verification, verifiedAt: athlete.verifiedAt, locale });
  const asks = profileAsks({ sex: athlete.sex, country: athlete.country });
  const showCountry = access.publicProfile && !asks.country;
  const hasWave = hasEntryThisWeek(athlete.entries);
  const now = appNow();
  const nameLocked = !displayNameChangeAllowed(athlete.displayNameChangedAt, now);
  const nameLockedNotice =
    nameLocked && athlete.displayNameChangedAt
      ? displayNameLockedNotice(displayNameUnlockAt(athlete.displayNameChangedAt), locale === "pt" ? "pt" : "en")
      : null;

  return (
    <section data-testid="owner-profile" className="mt-12 border-t border-line pt-10">
      {badge ? <p className="text-xs uppercase tracking-[0.22em] text-gold">{badge}</p> : null}
      <h2 className="mt-2 font-serif text-4xl">{athlete.displayName}</h2>
      <p className="mt-3 text-sm text-ink/70">
        {CATEGORY_LABEL[category]}. {t.genderLine} {sexLabel(athlete.sex, locale)}.
        {showCountry ? ` ${t.country} ${countryName(athlete.country, locale)}.` : ""}
      </p>
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        {[[t.seasonPoints, formatPoints(points)]].map(([label, value]) => (
          <div key={label} className="border border-line bg-white px-3 py-3">
            <dt className="text-xs uppercase tracking-wider text-ink/55">{label}</dt>
            <dd className="mt-1 font-serif text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink/60">{locale === "pt" ? SEASON_POINTS_NOTE_PT : SEASON_POINTS_NOTE}</p>
      <p className="mt-3 text-sm">
        {judgingDutyLine({ remaining: queue.dutyRemaining, waived: queue.dutyWaived, hasWave, sealed: queue.sealed, entries: athlete.entries, now: appNow() }, locale)}
        {hasWave ? null : (
          <>
            {" "}
            <Link href={keepPtPath("/enter", locale)} className="text-ocean">
              {SUBMIT_MY_WAVE[locale]}
            </Link>
          </>
        )}
      </p>
      <p className="mt-2 text-sm" data-testid="credit-balance">
        {creditLine(credits, locale)}
      </p>
      <p className="mt-2 text-sm text-ink/60">
        {t.fixedBirth}
        {access.band === "18+" && account?.signedUpMinor && !account.publicOptIn ? (
          <form action={optInPublicProfile} className="mt-4">
            <p>{t.optInBody}</p>
            <button className="mt-2 border border-ocean px-3 py-2 text-ocean" type="submit">
              {t.optInButton}
            </button>
          </form>
        ) : null}
        {access.visibility === "ranked-private" ? ` ${t.until18}` : ""}
      </p>
      <div className="mt-8">
        <ProfileForm
          displayName={athlete.displayName}
          handle={athlete.slug ?? ""}
          displayNameLocked={nameLocked}
          displayNameLockedNotice={nameLockedNotice}
          city={athlete.city ?? ""}
          club={athlete.club ?? ""}
          country={athlete.country}
          bio={athlete.bio ?? ""}
          hashtags={athlete.hashtags.join(", ")}
          walletNetwork={athlete.walletNetwork ?? ""}
          walletAddress={athlete.walletAddress ?? ""}
          showWallet={access.wallet && walletFieldEnabled()}
          privateProfile={!access.publicProfile}
          locale={locale}
          askCountry={access.publicProfile && asks.country}
        />
      </div>
      <section className="mt-10">
        <h2 className="font-serif text-3xl">{locale === "pt" ? "Passkey" : "Passkey"}</h2>
        <p className="mt-2 text-sm text-ink/70">
          {locale === "pt"
            ? "Se você perder o Google ou a Apple, cadastre uma Passkey. Nunca criamos senha."
            : "If you lose Google or Apple, enroll a passkey. We never create a password."}
        </p>
        <div className="mt-4 max-w-sm">
          <PasskeyButtons locale={locale === "pt" ? "pt" : "en"} mode="register" afterRegister={locale === "pt" ? "/pt/profile" : "/profile"} />
        </div>
      </section>
      <section className="mt-10">
        <h2 className="font-serif text-3xl">{t.yourData}</h2>
        <p className="mt-2 text-sm text-ink/70">{t.yourDataBody}</p>
        <PrivacyRequestForm locale={locale} />
        <p className="mt-4 text-sm">
          <Link href="/account/defense" className="text-ocean">
            {t.defenseLink}
          </Link>
        </p>
      </section>
    </section>
  );
}
