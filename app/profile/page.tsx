import type { Metadata } from "next";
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
import { SEASON_POINTS_NOTE } from "@/lib/season-rank";
import { dutyStatusLine } from "@/lib/tribunal";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, birthDate: true, role: true, signedUpMinor: true, publicOptIn: true },
  });
  if (account?.accountStatus === "PENDING_GUARDIAN") redirect("/guardian");
  const athlete = await getAthleteByUser(session.user.id);

  if (!athlete) {
    if (account?.role !== "ADMIN" && account?.birthDate) {
      return (
        <div className="mx-auto max-w-xl px-5 py-12">
          <h1 className="font-serif text-5xl">Finish your profile</h1>
          <p className="mt-4 text-ink/75">
            Your guardian has accepted. Choose a gender division to enter a wave. The date of birth from signup stays as it is.
            The public name is your nickname.
          </p>
          <div className="mt-8">
            <CompleteProfileForm
              privateProfile={
                !athleteAccess({
                  birthDate: account.birthDate,
                  accountStatus: "ACTIVE",
                  signedUpMinor: account.signedUpMinor,
                  publicOptIn: account.publicOptIn,
                }).publicProfile
              }
            />
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">The house does not compete</h1>
        <p className="mt-4 text-ink/75">This account belongs to the desk. It has no athlete profile and does not enter the rankings.</p>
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
  const points = pointsForAthlete(await getSeasonRankings(), athlete.id);
  const badge = verificationBadge({ tier: athlete.verification, verifiedAt: athlete.verifiedAt });

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      {badge ? <p className="text-xs uppercase tracking-[0.22em] text-gold">{badge}</p> : null}
      <h1 className="mt-2 font-serif text-5xl">{athlete.displayName}</h1>
      <p className="mt-3 text-sm text-ink/70">
        Age division {CATEGORY_LABEL[category]}. Gender division {sexLabel(athlete.sex)}.
      </p>
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        {[["Season points", formatPoints(points)]].map(([label, value]) => (
          <div key={label} className="border border-line bg-white px-3 py-3">
            <dt className="text-xs uppercase tracking-wider text-ink/55">{label}</dt>
            <dd className="mt-1 font-serif text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink/60">{SEASON_POINTS_NOTE}</p>
      <p className="mt-3 text-sm">{dutyStatusLine(queue.pending)}</p>
      <p className="mt-2 text-sm text-ink/60">
        Sex and date of birth stay fixed after signup. You cannot change the date. The desk can correct a mistake. It sets
        the division and it is not published.
        {access.band === "18+" && account?.signedUpMinor && !account.publicOptIn ? (
          <form action={optInPublicProfile} className="mt-4">
            <p>You are 18. Your profile and videos stay private until you opt in.</p>
            <button className="mt-2 border border-ocean px-3 py-2 text-ocean" type="submit">
              Make my profile and videos public
            </button>
          </form>
        ) : null}
        {access.visibility === "ranked-private"
          ? " Until you turn 18 your waves are ranked under your nickname, with no public video and no public profile. Search engines are asked not to index those pages. Your guardian can delete the account from the link we emailed."
          : ""}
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
        />
      </div>
      <section className="mt-10">
        <h2 className="font-serif text-3xl">Your data</h2>
        <p className="mt-2 text-sm text-ink/70">
          Ask for a copy, a correction, or deletion. We answer a deletion request within 15 days. The account is removed
          or anonymized. A published ranking is not reopened. Hashes that keep a banned wave from being entered again
          can stay.
        </p>
        <PrivacyRequestForm />
        <p className="mt-4 text-sm">
          <a href="/account/defense" className="text-ocean">
            Defense, if your account is suspended
          </a>
        </p>
      </section>
    </div>
  );
}
