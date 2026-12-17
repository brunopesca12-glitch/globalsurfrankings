import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { entryWeekLabel } from "@/lib/season-clock";
import { copy, longDatePt } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).judgingHistory };
}

export default async function JudgeHistoryPage() {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const t = copy(locale);
  const queue = await ensureWeeklyQueue(session.user.id);
  if (!queue.college) redirect("/judge");

  const mine = await prisma.ballot.findMany({
    where: { userId: session.user.id, status: "SEALED" },
    orderBy: { sealedAt: "desc" },
    take: 40,
    select: {
      id: true,
      sealedAt: true,
      isoYear: true,
      isoWeek: true,
    },
  });
  const note =
    locale === "pt"
      ? "Na Temporada 1, o volume e a concordância de cada juiz ficam só no registro interno. Não há pontuação, nível, selo nem ranking público de juiz."
      : "In Season 1, judge volume and concordance stay on the internal record. There is no public score, level, badge, or judge ranking.";

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 md:py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.yourRecord}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.yourComparisons}</h1>
      <p className="mt-3 text-sm text-ink/70">
        <Link href="/judge" className="text-ocean">
          {t.backWeek}
        </Link>
      </p>
      <p className="mt-4 max-w-2xl text-sm text-ink/75">{note}</p>
      <p className="mt-6 text-sm text-ink/70">
        {locale === "pt" ? "Cédulas registradas" : "Ballots recorded"}: {mine.length}
      </p>

      <ul className="mt-4 divide-y divide-line border border-line bg-white">
        {mine.length === 0 ? <li className="px-4 py-4 text-sm text-ink/70">{t.noneSaved}</li> : null}
        {mine.map((ballot) => (
          <li key={ballot.id} className="px-4 py-3 text-sm">
            <p>
              {entryWeekLabel(ballot.isoYear, ballot.isoWeek, new Date())}
              {ballot.sealedAt
                ? ` · ${locale === "pt" ? longDatePt(ballot.sealedAt.toISOString().slice(0, 10)) : formatDate(ballot.sealedAt.toISOString().slice(0, 10))}`
                : ""}
            </p>
            <p className="text-ink/70">{locale === "pt" ? "Cédula registrada." : "Ballot recorded."}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
