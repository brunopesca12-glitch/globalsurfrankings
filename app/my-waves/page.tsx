import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAthleteByUser } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { athletePagePath } from "@/lib/athlete-card";

export const metadata: Metadata = { title: "My waves" };

/** Bruno 09/12 10:25/10:27: My waves and Profile are one page, the owner's view of /athlete/<slug>. */
export default async function MyEntriesPage() {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (account.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  const athlete = await getAthleteByUser(session.user.id);
  if (!athlete) redirect(keepPtPath("/profile", locale));

  redirect(keepPtPath(athletePagePath(athlete.slug), locale));
}
