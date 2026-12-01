import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EntryForm } from "@/components/Forms";
import { auth } from "@/lib/auth";
import { athleteAccess } from "@/lib/minor-privacy";
import { visibleModalities } from "@/lib/big-wave";
import { themesFor } from "@/lib/catalogue";
import { SEASON_ONE, utcCalendarDay } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { isoWeek } from "@/lib/iso-week";
import { themeIsOpen } from "@/lib/entry-rules";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { uploadCeiling, uploadLimitLabel } from "@/lib/upload-limit";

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
  const today = utcCalendarDay(new Date());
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
  const queue = await ensureWeeklyQueue(session.user.id);
  const week = isoWeek(new Date());
  const used = await prisma.entry.findMany({
    where: { athleteId: athlete.id, isoYear: week.isoYear, isoWeek: week.isoWeek },
    select: { theme: { select: { slug: true } } },
  });
  const usedSlugs = used.map((entry) => entry.theme.slug);
  const locale = await getLocale();
  const t = copy(locale);
  const blobUpload = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  const uploadLimit = uploadCeiling(blobUpload);
  const themeOptions = themes.map((theme) => ({
    ...theme,
    name: locale === "pt" ? (themesFor(category).find((item) => item.slug === theme.slug)?.namePt ?? theme.name) : theme.name,
  }));

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Enter">
        <Link href="/ranking" className="text-ocean">{t.rankings}</Link>
        <Link href="/lineup" className="text-ocean">{t.lineup}</Link>
        <Link href="/judge" className="text-ocean">{t.judge}</Link>
      </nav>
      <p className="mt-6 text-xs uppercase tracking-[0.22em] text-gold">{CATEGORY_LABEL[category]}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.enterTitle}</h1>
      <aside className="mt-6 border border-line bg-white px-4 py-4">
        <p className="font-serif text-2xl">{t.judge}</p>
        <p className="mt-2 text-sm text-ink/75">
          {queue.pending === 1 ? t.leftOne : `${queue.pending} ${t.leftMany}`}
        </p>
        <Link href="/judge/ballot" className="mt-3 inline-flex min-h-12 items-center text-ocean">
          {t.judgeNow}
        </Link>
      </aside>
      <p className="mt-4 text-ink/75">
        {t.enterLead} {t.recordHint} {uploadLimitLabel(uploadLimit)}. Current week (Monday to Sunday, UTC, Sunday 21:00 to Sunday 20:59, São Paulo time): {week.isoYear}-W
        {String(week.isoWeek).padStart(2, "0")}.
      </p>
      <div className="mt-8">
        <EntryForm
          themes={themeOptions}
          pendingBallots={queue.pending}
          usedSlugs={usedSlugs}
          poolChoiceLabel={locale === "pt" ? "Piscina" : "Pool"}
          blobUpload={blobUpload}
          privateUpload={!access.publicProfile}
          locale={locale}
          minor={access.band === "13-15" || access.band === "16-17"}
        />
      </div>
    </div>
  );
}
