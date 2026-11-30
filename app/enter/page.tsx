import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryForm } from "@/components/Forms";
import { auth } from "@/lib/auth";
import { athleteAccess } from "@/lib/minor-privacy";
import { visibleModalities } from "@/lib/big-wave";
import { themesFor } from "@/lib/catalogue";
import { saoPauloToday } from "@/lib/age";
import { SEASON_ONE, preseasonGate, showClosedTestNotice } from "@/lib/seasons";
import { CATEGORY_LABEL, categoryFor, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { readWeeklyQueue } from "@/lib/judge-queue";
import { isoWeek } from "@/lib/iso-week";
import { themeIsOpen } from "@/lib/entry-rules";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { maxUploadBytes, uploadCeiling, uploadLimitLabel } from "@/lib/upload-limit";

export const metadata: Metadata = { title: "Enter a wave" };
export const maxDuration = 60;

export default async function EnterPage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, accountStatus: true, signedUpMinor: true, publicOptIn: true, suspendedAt: true },
  });
  if (!account) redirect("/sign-in");
  if (account.suspendedAt) redirect("/account");
  if (account.accountStatus === "PENDING_GUARDIAN") redirect("/guardian");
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
  const today = saoPauloToday();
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
  const queue = await readWeeklyQueue(session.user.id);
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
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{CATEGORY_LABEL[category]}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.enterTitle}</h1>
      {showClosedTestNotice(today, account.email) ? (
        <p className="mt-4 border border-line bg-white px-3 py-2 text-sm">{t.closedTestNotice}</p>
      ) : null}
      <p className="mt-4 text-ink/75">
        {t.enterLead} {t.recordHint} {uploadLimitLabel(uploadLimit)}. {t.enterWeek}: {week.isoYear}-W
        {String(week.isoWeek).padStart(2, "0")}.
      </p>
      {preseasonGate(today, account.email) === "closed" ? (
        <p className="mt-6 text-sm">{t.decemberClosed}</p>
      ) : (
        <div className="mt-8">
          <EntryForm
            themes={themeOptions}
            pendingBallots={queue.pending}
            usedSlugs={usedSlugs}
            poolChoiceLabel={locale === "pt" ? "Piscina" : "Pool"}
            blobUpload={blobUpload}
            uploadBytes={maxUploadBytes()}
            privateUpload={!access.publicProfile}
            locale={locale}
            minor={access.band === "13-15" || access.band === "16-17"}
          />
        </div>
      )}
    </div>
  );
}
