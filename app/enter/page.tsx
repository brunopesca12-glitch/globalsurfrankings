import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EntryForm } from "@/components/Forms";
import { TermsReacceptForm } from "@/components/TermsReacceptForm";
import { auth } from "@/lib/auth";
import { bandNeedsGuardian, saoPauloToday } from "@/lib/age";
import { termsCoverEntry } from "@/lib/legal";
import { athleteAccess } from "@/lib/minor-privacy";
import { visibleModalities } from "@/lib/big-wave";
import { THEMES } from "@/lib/catalogue";
import { ageOn, categoryLabel, eligibleDivisions, inducedDivision, parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { judgingCreditsForUser, shownJudgeCount } from "@/lib/entry-hold";
import { creditSubmitNotice } from "@/lib/judging-credits";
import { appNow } from "@/lib/qa-clock";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { submissionClose, submissionWeek, weekKey } from "@/lib/iso-week";
import { themeIsOpen } from "@/lib/entry-rules";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { weekCloseSentence, weekJudgeRank } from "@/lib/week-close-copy";
import { ENTER_NO_WAVES_NOTICE } from "@/lib/login-destination";
import { blobReadWriteToken } from "@/lib/blob-token";
import { captureWindowNotice } from "@/lib/footage";
import { seasonBanReminder } from "@/lib/entry-confirmations";
import { activeCaptureWindow } from "@/lib/seasons";
import { listSpotChoices } from "@/lib/subranking-board";

export const metadata: Metadata = { title: "Enter a wave" };
export const maxDuration = 300;

export default async function EnterPage(props: {
  searchParams?: Promise<{ notice?: string | string[] }>;
}) {
  const locale = await getLocale();
  const session = await auth();
  const query = props.searchParams ? await props.searchParams : {};
  const notice = query.notice;
  const showNoWavesNotice = (Array.isArray(notice) ? notice[0] : notice) === ENTER_NO_WAVES_NOTICE;
  if (!session?.user) return redirectToSignIn(locale);
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, signedUpMinor: true, publicOptIn: true, termsVersion: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (account.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  const athlete = await prisma.athlete.findUnique({ where: { userId: session.user.id } });
  if (!athlete) redirect(keepPtPath("/profile", locale));
  const access = athleteAccess({
    birthDate: athlete.birthDate,
    accountStatus: account?.accountStatus ?? "ACTIVE",
    signedUpMinor: account?.signedUpMinor ?? false,
    publicOptIn: account?.publicOptIn ?? false,
  });

  const now = new Date();
  const today = saoPauloToday(now);
  // Items 9, 9b, 9c: age on the wave date (the submission day), and the divisions the athlete may choose.
  const ageOnWave = ageOn(athlete.birthDate, parseDateOnly(today)!);
  const themes = visibleModalities(
    THEMES.filter((theme) => themeIsOpen(theme.finaleOn, today)),
    athlete.birthDate.toISOString().slice(0, 10),
    today,
  ).map((theme) => ({
      slug: theme.slug,
      name: theme.name,
      poolOnly: theme.poolOnly,
      oceanOnly: theme.oceanOnly,
    }));
  const queue = await ensureWeeklyQueue(session.user.id);
  const credits = await judgingCreditsForUser(prisma, session.user.id, appNow());
  const week = submissionWeek(now);
  const used = await prisma.entry.findMany({
    where: { athleteId: athlete.id, isoYear: week.isoYear, isoWeek: week.isoWeek },
    select: { theme: { select: { slug: true } } },
  });
  const usedSlugs = used.map((entry) => entry.theme.slug);
  const t = copy(locale);
  const blobUpload = Boolean(blobReadWriteToken());
  const minorEntrant = access.band != null && bandNeedsGuardian(access.band);
  const needsTermsReaccept = !minorEntrant && !termsCoverEntry(account.termsVersion);
  const themeOptions = themes.map((theme) => ({
    ...theme,
    name: locale === "pt" ? (THEMES.find((item) => item.slug === theme.slug)?.namePt ?? theme.name) : theme.name,
    oneLiner: locale === "pt" ? (THEMES.find((item) => item.slug === theme.slug)?.oneLinerPt ?? "") : (THEMES.find((item) => item.slug === theme.slug)?.oneLiner ?? ""),
    divisions: eligibleDivisions(ageOnWave, theme.slug).map((code) => ({ code, label: categoryLabel(code, locale) })),
    induced: inducedDivision(ageOnWave, theme.slug),
  }));

  const weekCode = weekKey(week.isoYear, week.isoWeek);
  const spotChoices = await listSpotChoices().catch(() => []);
  const closeAt = submissionClose(week.isoYear, week.isoWeek).toISOString();
  const facts = [
    { icon: "wave", text: t.oneWaveWeek },
    { icon: "video", text: t.recordLimit },
    { icon: "week", text: weekCloseSentence(locale) },
  ] as const;

  return (
    <div className="mx-auto max-w-xl px-5 py-4">
      {showNoWavesNotice ? (
        <p className="mb-4 border border-line bg-white px-3 py-3 text-base text-ink/80" role="status">
          {t.enterNoWavesNotice}
        </p>
      ) : null}
      <h1 className="font-serif text-3xl">{t.enterTitle}</h1>
      <ul className="mt-3 space-y-1 text-sm">
        {facts.map((fact) => (
          <li
            key={fact.icon}
            className="flex items-center gap-2"
            data-iso-week={fact.icon === "week" ? weekCode : undefined}
          >
            <FactIcon name={fact.icon} />
            {fact.icon === "week" ? <time dateTime={closeAt}>{fact.text}</time> : <span>{fact.text}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm" data-testid="capture-window">
        {captureWindowNotice(activeCaptureWindow(now), locale)}
      </p>
      <p className="mt-2 text-sm text-ink/80" data-testid="enter-season-ban-reminder">
        {seasonBanReminder(locale)}
      </p>
      <p className="mt-2 text-sm text-ink/75" data-testid="week-schedule">
        {weekJudgeRank(locale)}
      </p>
      <p className="mt-3 border border-line bg-white px-3 py-2 text-sm" data-testid="credit-notice" role="status">
        {creditSubmitNotice(credits, locale)}
      </p>
      <details className="mt-3 text-sm text-ink/75">
        <summary className="cursor-pointer text-ink">{t.details}</summary>
        <p className="mt-2">
          {t.enterLead}{" "}
          {locale === "pt"
            ? "Semana atual: as inscrições fecham na sexta às 23:59 (UTC). Uma onda enviada depois disso entra na semana seguinte."
            : "Current week: submissions close on Friday at 23:59 UTC. A wave submitted after that enters the following week."}{" "}
          <time dateTime={weekCode}>{weekCode}</time>.
        </p>
      </details>
      <div className="mt-4">
        {needsTermsReaccept ? (
          <TermsReacceptForm locale={locale} />
        ) : (
        <EntryForm
          themes={themeOptions}
          divisionChoice
          usedSlugs={usedSlugs}
          poolChoiceLabel={locale === "pt" ? "Piscina de ondas" : "Wave pool"}
          blobUpload={blobUpload}
          privateUpload={!access.publicProfile}
          locale={locale}
          minor={access.band != null && bandNeedsGuardian(access.band)}
          spotChoices={spotChoices}
          afterStepOne={
            <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
              <span className="font-serif text-lg">{t.judge}</span>
              <span className="text-ink/70">{shownJudgeCount(queue) === 1 ? t.leftOne : `${shownJudgeCount(queue)} ${t.leftMany}`}</span>
              {queue.open > 0 ? (
                <Link href="/judge/ballot" className="text-ocean">
                  {t.judgeNow}
                </Link>
              ) : null}
            </p>
          }
        />
        )}
      </div>
    </div>
  );
}

function FactIcon({ name }: { name: "wave" | "video" | "week" }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true as const, className: "shrink-0 text-ocean" };
  if (name === "wave") {
    return (
      <svg {...common}>
        <path d="M1 10c2-3 3-3 5 0s3 3 5 0 3-3 4 0" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (name === "video") {
    return (
      <svg {...common}>
        <rect x="1.5" y="3.5" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10.5 7.5 14 5.5v5l-3.5-2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="2" y="3" width="12" height="11" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 6.5h12M5 2v2M11 2v2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
