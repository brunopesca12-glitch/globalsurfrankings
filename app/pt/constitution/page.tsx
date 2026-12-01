import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PtConstitutionPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <div className="space-y-3 leading-relaxed text-ink/80">
        <p>
          A Constituição da Season One será publicada nesta página depois da revisão jurídica e da aprovação, e antes
          da abertura da temporada, em 1º de janeiro de 2027. A versão pública será a v1.2.
        </p>
        <p>
          Até lá, as regras que valem no site estão em{" "}
          <Link href="/pt/rules" className="text-ocean hover:underline">Regras</Link>.
        </p>
        <p>
          Os documentos complementares aparecerão em{" "}
          <Link href="/documentos" className="text-ocean hover:underline">
            /documentos
          </Link>{" "}
          quando tiverem sido aprovados para publicação.
        </p>
      </div>
    </div>
  );
}
