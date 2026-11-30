import { ageBand, meetsMinimumAge, saoPauloToday } from "@/lib/age";
import { cronAuthorized } from "@/lib/cron-auth";
import { prisma } from "@/lib/db";
import { VERDICT_FROM, sendVerdictEmail, verdictLetter } from "@/lib/mailer";
import { readMinimumAge, type MinimumAge } from "@/lib/min-age";

export { cronAuthorized };

/** Monday noon America/Sao_Paulo. Vercel cron is a fixed UTC value (`0 15 * * 1`). Brazil has had no DST since 2019 (Decreto 9.772/2019). If DST returns (UTC−2), change the cron to `0 14 * * 1` so the drop stays at noon São Paulo; do not change the UTC week boundary. */
export function isSaoPauloMonday(now: Date): boolean {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  }).format(now);
  return weekday.startsWith("Mon");
}

/** Below the floor, or still under 18 without an accepted guardian consent, gets no mail. */
export function verdictMailAllowed(input: {
  birthIso: string | null;
  hasAcceptedConsent: boolean;
  todayIso: string;
  minAge: MinimumAge;
}): boolean {
  if (!input.birthIso || !meetsMinimumAge(input.birthIso, input.todayIso, input.minAge)) return false;
  const band = ageBand(input.birthIso, input.todayIso);
  if (band !== "18+" && !input.hasAcceptedConsent) return false;
  return true;
}

export async function notifyMondayVerdict(origin: string): Promise<{
  sent: number;
  failed: number;
  skipped: "not_configured" | "none" | null;
  from: string;
}> {
  const run = await prisma.verdictRun.findFirst({
    orderBy: { createdAt: "desc" },
    include: {
      verdicts: {
        include: {
          entry: {
            include: {
              placement: { select: { place: true } },
              theme: { select: { name: true, slug: true } },
              athlete: {
                include: {
                  user: {
                    select: {
                      email: true,
                      name: true,
                      guardianConsents: { where: { revokedAt: null }, select: { id: true }, take: 1 },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!run || run.placed < 1) return { sent: 0, failed: 0, skipped: "none", from: VERDICT_FROM };

  const byEmail = new Map<string, { name: string; lines: { place: number; title: string }[] }>();
  const seen = new Set<string>();
  const todayIso = saoPauloToday();
  const minAge = readMinimumAge();
  for (const verdict of run.verdicts) {
    if (seen.has(verdict.entryId)) continue;
    seen.add(verdict.entryId);
    const place = verdict.entry.placement?.place;
    if (!place) continue;
    const athlete = verdict.entry.athlete;
    if (
      !verdictMailAllowed({
        birthIso: athlete.birthDate.toISOString().slice(0, 10),
        hasAcceptedConsent: athlete.user.guardianConsents.length > 0,
        todayIso,
        minAge,
      })
    ) {
      continue;
    }
    const email = athlete.user.email;
    const current = byEmail.get(email) ?? { name: athlete.user.name, lines: [] };
    current.lines.push({ place, title: verdict.entry.theme.name });
    byEmail.set(email, current);
  }
  if (byEmail.size === 0) return { sent: 0, failed: 0, skipped: "none", from: VERDICT_FROM };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey?.trim()) return { sent: 0, failed: 0, skipped: "not_configured", from: VERDICT_FROM };

  const revealUrl = `${origin.replace(/\/$/, "")}/verdict`;
  let sent = 0;
  let failed = 0;
  let blocked = 0;
  for (const [email, athlete] of byEmail) {
    const letter = verdictLetter({ name: athlete.name, lines: athlete.lines, revealUrl });
    const result = await sendVerdictEmail({ apiKey, to: email, letter });
    if (result.sent) sent += 1;
    else if (result.reason === "not_configured") blocked += 1;
    else failed += 1;
  }
  if (blocked > 0 && sent === 0 && failed === 0) return { sent: 0, failed: 0, skipped: "not_configured", from: VERDICT_FROM };
  return { sent, failed, skipped: null, from: VERDICT_FROM };
}
