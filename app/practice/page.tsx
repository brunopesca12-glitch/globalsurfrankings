import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PracticeDesk } from "@/components/desktop/PracticeDesk";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/locale";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { listPoolClips } from "@/lib/showcase-pool";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage({
  searchParams,
}: {
  searchParams?: Promise<{ replay?: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const query = (await searchParams) ?? {};
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { judgeOnboardedAt: true },
  });
  if (user?.judgeOnboardedAt && query.replay !== "1") {
    redirect(locale === "pt" ? "/pt/judge" : "/judge");
  }
  const clips = await listPoolClips(3);
  return <PracticeDesk locale={locale} clips={clips} />;
}
