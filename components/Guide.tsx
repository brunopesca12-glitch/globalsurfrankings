import Link from "next/link";
import type { ReactNode } from "react";
import { AUDIENCE_LINKS } from "@/lib/public-site";

const ALSO = [
  ...AUDIENCE_LINKS,
  { href: "/rules", label: "Rules" },
  { href: "/calendar", label: "Calendar" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function GuidePage({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: string;
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{eyebrow}</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">{title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink/80">{lede}</p>
      {children}
      <nav aria-label="Also on GSR" className="mt-12 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-6 text-sm">
        {ALSO.map((link) => (
          <Link key={link.href} href={link.href} className="text-ocean hover:underline">
            {link.label}
          </Link>
        ))}
      </nav>
    </article>
  );
}

export function GuideSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-12">
      <h2 className="font-serif text-3xl leading-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-ink/80">{children}</div>
    </section>
  );
}
