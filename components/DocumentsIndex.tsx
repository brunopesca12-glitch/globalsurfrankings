import Link from "next/link";
import type { Locale } from "@/lib/locale-path";

const COPY = {
  en: {
    title: "Documents",
    items: [
      { href: "/rules", title: "The GSR Constitution", note: "below the summary" },
      { href: "/terms", title: "Terms of Use", note: "" },
      { href: "/privacy", title: "Privacy Policy", note: "" },
    ],
  },
  pt: {
    title: "Documentos",
    items: [
      { href: "/pt/rules", title: "A Constituição da GSR", note: "abaixo do resumo" },
      { href: "/pt/terms", title: "Termos de uso", note: "" },
      { href: "/pt/privacy", title: "Política de privacidade", note: "" },
    ],
  },
} as const;

export function DocumentsIndex({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-serif text-5xl">{copy.title}</h1>
      <ul className="mt-8 space-y-3 text-lg">
        {copy.items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="text-ocean hover:underline">
              {item.title}
            </Link>
            {item.note ? <span className="text-ink/70">, {item.note}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
