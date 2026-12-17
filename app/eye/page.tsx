import type { Metadata } from "next";
import Link from "next/link";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Eye" };

export default async function EyePage() {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale, "/eye");
  const recorded = await prisma.ballot.count({
    where: { userId: session.user.id, status: "SEALED" },
  });
  const title = locale === "pt" ? "Olho" : "Eye";
  const note =
    locale === "pt"
      ? "Na Temporada 1, o volume e a concordância de cada juiz ficam só no registro interno. Não há pontuação, nível nem selo públicos."
      : "In Season 1, judge volume and concordance stay on the internal record. There is no public score, level, or badge.";
  const volume = locale === "pt" ? "Cédulas registradas" : "Ballots recorded";

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/judge" className="hover:text-ocean">
          {locale === "pt" ? "Juiz" : "Judge"}
        </Link>
      </p>
      <h1 className="mt-3 font-serif text-6xl leading-none">{title}</h1>
      <p className="mt-4 text-ink/75">{note}</p>
      <p className="mt-8 border border-line bg-white px-4 py-4 text-sm">
        {volume}: {recorded}
      </p>
    </div>
  );
}
