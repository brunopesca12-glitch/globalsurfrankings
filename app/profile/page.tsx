import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { optInPublicProfile } from "@/app/actions/profile";
import { CompleteProfileForm, ProfileForm } from "@/components/Forms";
import { PrivacyRequestForm } from "@/components/PrivacyRequestForm";
import { auth } from "@/lib/auth";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { getAthleteByUser, getSeasonRankings, pointsForAthlete } from "@/lib/data";
import { formatPoints, sexLabel, verificationBadge } from "@/lib/format";
import { walletFieldEnabled } from "@/lib/wallet";
import { athleteAccess } from "@/lib/minor-privacy";
import { prisma } from "@/lib/db";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { SEASON_POINTS_NOTE, SEASON_POINTS_NOTE_PT } from "@/lib/season-rank";
import { copy } from "@/lib/i18n";
import { countryName } from "@/lib/countries";
import { getLocale, localeFromCookieAndLanguage } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { profileAsks } from "@/lib/profile-asks";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { SUBMIT_MY_WAVE, hasEntryThisWeek, judgingCreditsForUser, judgingDutyLine } from "@/lib/entry-hold";
import { creditLine } from "@/lib/judging-credits";
import { appNow } from "@/lib/qa-clock";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const locale = await getLocale();
  if (locale !== "pt" && (await localeFromCookieAndLanguage()) === "pt") redirect(keepPtPath("/profile", "pt"));
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, birthDate: true, role: true, signedUpMinor: true, publicOptIn: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (account.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  const t = copy(locale);
  const athlete = await getAthleteByUser(session.user.id);

  if (!athlete) {
    if (account?.role !== "ADMIN" && account?.birthDate) {
      const missing = profileAsks({ sex: null, country: null });
      const finishing = athleteAccess({
        birthDate: account.birthDate,
        accountStatus: "ACTIVE",
        signedUpMinor: account.signedUpMinor,
        publicOptIn: account.publicOptIn,
      });
      return (
        <div className="mx-auto max-w-xl px-5 py-12">
          <h1 className="font-serif text-5xl">{t.finishProfile}</h1>
          <p className="mt-4 text-ink/75">{t.finishProfileBody}</p>
          <div className="mt-8">
            <CompleteProfileForm
              locale={locale}
              askSex={missing.sex}
              askCountry={finishing.publicProfile && missing.country}
              privateProfile={!finishing.publicProfile}
            />
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">{t.houseTitle}</h1>
        <p className="mt-4 text-ink/75">{t.houseBody}</p>
      </div>
    );
  }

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

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      {badge ? <p className="text-xs uppercase tracking-[0.22em] text-gold">{badge}</p> : null}
      <h1 className="mt-2 font-serif text-5xl">{athlete.displayName}</h1>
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
        <h2 className="font-serif text-3xl">{t.yourData}</h2>
        <p className="mt-2 text-sm text-ink/70">{t.yourDataBody}</p>
        <PrivacyRequestForm locale={locale} />
        <p className="mt-4 text-sm">
          <Link href="/account/defense" className="text-ocean">
            {t.defenseLink}
          </Link>
        </p>
      </section>
    </div>
  );
}
