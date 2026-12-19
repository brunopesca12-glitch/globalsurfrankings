import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isUserCurrentlyBanned } from "@/lib/ban";
import { JudgeDesk } from "@/components/desktop/JudgeDesk";
import { JudgeDoor } from "@/components/desktop/JudgeDoor";
import { OAuthButtons } from "@/components/OAuthButtons";
import { auth } from "@/lib/auth";
import { countryOptions } from "@/lib/countries";
import { eligibilityFor } from "@/lib/eligibility";
import { loadJudgeContext } from "@/lib/judge-context";
import { readPostAuthJudgeState, sealedAtPlace } from "@/lib/judge-queue";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { readMinimumAge } from "@/lib/min-age";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).judge };
}

export default async function JudgeHomePage({
  searchParams,
}: {
  searchParams?: Promise<{ placed?: string; undo?: string; earned?: string; intent?: string; recheck?: string; place?: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  const query = (await searchParams) ?? {};
  const intent = query.intent === "submit";
  if (!session?.user) {
    const callback = `${locale === "pt" ? "/pt/judge" : "/judge"}${intent ? "?intent=submit" : ""}`;
    return (
      <>
        <JudgeDoor locale={locale} minAge={readMinimumAge()} countries={countryOptions(locale)} intent={intent} />
        <div className="mx-auto w-full max-w-lg px-4 pb-12">
          <OAuthButtons
            locale={locale}
            callbackUrl={callback}
            labels={{
              google: locale === "pt" ? "Continuar com Google" : "Continue with Google",
              apple: locale === "pt" ? "Continuar com Apple" : "Continue with Apple",
            }}
          />
        </div>
      </>
    );
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { seats: true, athlete: { select: { id: true } } },
  });
  if (!user) {
    const callback = `${locale === "pt" ? "/pt/judge" : "/judge"}${intent ? "?intent=submit" : ""}`;
    return (
      <>
        <JudgeDoor locale={locale} minAge={readMinimumAge()} countries={countryOptions(locale)} intent={intent} />
        <div className="mx-auto w-full max-w-lg px-4 pb-12">
          <OAuthButtons
            locale={locale}
            callbackUrl={callback}
            labels={{
              google: locale === "pt" ? "Continuar com Google" : "Continue with Google",
              apple: locale === "pt" ? "Continuar com Apple" : "Continue with Apple",
            }}
          />
        </div>
      </>
    );
  }
  const t = copy(locale);
  if (isUserCurrentlyBanned(user)) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.closed}</h1>
      </div>
    );
  }
  if (user.suspendedAt) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.suspended}</h1>
        <p className="mt-4 text-lg text-ink/80">{t.defense}</p>
        <Link href="/account/defense" className="mt-6 inline-block text-ocean">
          {t.writeDefense}
        </Link>
      </div>
    );
  }

  if (user.role === "ADMIN") {
    const adminTitle = locale === "pt" ? "Contas admin não podem julgar ondas." : "Admin accounts cannot judge waves.";
    const adminBody =
      locale === "pt"
        ? "Contas de operador gerenciam a plataforma e o veredito de segunda, então elas não colocam ondas. Entre com uma conta de atleta para julgar."
        : "Operator accounts manage the platform and Monday's verdict, so they do not place waves. Sign in with an athlete account to judge.";
    const goToAdmin = locale === "pt" ? "Ir para Admin" : "Go to Admin";
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{adminTitle}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">{adminBody}</p>
        <div className="mt-6 flex flex-wrap gap-4">
          <Link href="/admin/judge" className="inline-block text-ocean">
            {goToAdmin}
          </Link>
          <Link href="/" className="inline-block text-ocean">
            {t.rankings}
          </Link>
        </div>
      </div>
    );
  }

  const gate = await readPostAuthJudgeState(user.id).catch(() => ({ hasEligibleWave: false, onboarded: true }));
  if (!gate.onboarded) {
    const practice = locale === "pt" ? "/pt/practice" : "/practice";
    redirect(practice + (intent ? "?intent=submit" : ""));
  }

  const ctx = await loadJudgeContext();
  const athleteId = user.athlete?.id ?? null;
  const seat = eligibilityFor({
    role: user.role,
    hasAthlete: athleteId != null,
    seatedLegends: user.seats.some((row) => row.college === "LEGENDS"),
    seatedProfessionals: user.seats.some((row) => row.college === "PROFESSIONALS"),
    chamber: athleteId != null && ctx.chamberAthleteIds.has(athleteId),
    ranked: athleteId != null && ctx.enteredAthleteIds.has(athleteId),
    override: user.collegeOverride,
  });

  if (!seat.college) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-5xl">{t.notJudging}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">{t.notJudgingBody}</p>
        <Link href={keepPtPath("/ranking", locale)} className="mt-6 inline-block text-ocean">
          {t.rankings}
        </Link>
      </div>
    );
  }

  const recheckId = query.recheck ?? "";
  const recheckPlace = Number(query.place);
  if (recheckId && Number.isInteger(recheckPlace) && recheckPlace > 0) {
    const recorded = await sealedAtPlace(user.id, recheckId, recheckPlace);
    if (recorded) {
      redirect(
        keepPtPath(`/judge?placed=${recheckPlace}&undo=${encodeURIComponent(recheckId)}${query.earned === "1" ? "&earned=1" : ""}`, locale),
      );
    }
  }

  const placed = Number(query.placed);
  return (
    <JudgeDesk
      userId={user.id}
      locale={locale}
      placed={Number.isInteger(placed) && placed > 0 ? placed : null}
      undo={query.undo ?? ""}
      earned={query.earned === "1"}
      intent={intent}
    />
  );
}
