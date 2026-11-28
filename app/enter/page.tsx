import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryForm } from "@/components/Forms";
import { auth } from "@/lib/auth";
import { athleteAccess } from "@/lib/minor-privacy";
import { visibleModalities } from "@/lib/big-wave";
import { themesFor } from "@/lib/catalogue";
import { SEASON_ONE } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { isoWeek } from "@/lib/iso-week";
import { themeIsOpen } from "@/lib/entry-rules";
import { formatUsd } from "@/lib/format";
import { poolFeeCents } from "@/lib/pool-fee";

export const metadata: Metadata = { title: "Enter a wave" };
export const maxDuration = 60;

export default async function EnterPage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, signedUpMinor: true, publicOptIn: true },
  });
  if (account?.accountStatus === "PENDING_GUARDIAN") redirect("/guardian");
  const athlete = await prisma.athlete.findUnique({ where: { userId: session.user.id } });
  if (!athlete) redirect("/profile");
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });

  const asOf = parseDateOnly(SEASON_ONE.ageAsOf)!;
  const category = categoryFor(athlete.birthDate, asOf);
  const today = new Date().toISOString().slice(0, 10);
  const themes = visibleModalities(
    themesFor(category).filter((theme) => themeIsOpen(theme.finaleOn, today)),
    athlete.birthDate.toISOString().slice(0, 10),
    today,
  ).map((theme) => ({
      slug: theme.slug,
      name: theme.name,
      poolOnly: theme.poolOnly,
      oceanOnly: theme.oceanOnly,
    }));
  const fee = poolFeeCents();
  const queue = await ensureWeeklyQueue(session.user.id);
  const week = isoWeek(new Date());
  const used = await prisma.entry.findMany({
    where: { athleteId: athlete.id, isoYear: week.isoYear, isoWeek: week.isoWeek },
    select: { theme: { select: { slug: true } } },
  });
  const usedSlugs = used.map((entry) => entry.theme.slug);

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{CATEGORY_LABEL[category]}</p>
      <h1 className="mt-2 font-serif text-5xl">Enter a wave</h1>
      <p className="mt-4 text-ink/75">
        One wave per week in each modality. Wave Pool counts as its own modality. Biggest Paddle-In Wave is paddle-in
        only, with no tow-in, judged on the biggest paddled wave, and open from age 18. Entry is free.
        Upload the video file. The same file cannot be entered in two modalities, and the clip has to fit the title.
        If the check is unsure, the wave still goes in and the desk reviews it. Current ISO week: {week.isoYear}-W
        {String(week.isoWeek).padStart(2, "0")}.
      </p>
      <div className="mt-8">
        <EntryForm
          themes={themes}
          pendingBallots={queue.pending}
          usedSlugs={usedSlugs}
          poolChoiceLabel={fee > 0 ? `Pool · ${formatUsd(fee)}` : "Pool · free"}
          blobUpload={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
          privateUpload={!access.publicProfile}
        />
      </div>
    </div>
  );
}
