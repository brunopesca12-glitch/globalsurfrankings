import Link from "next/link";
import { FOOTER_LINKS, operatorName } from "@/lib/public-site";
import { SEASON_ONE } from "@/lib/seasons";

export function Footer() {
  const operator = operatorName();
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-8 text-sm text-ink/70">
        <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-ocean">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p>
            GSR™ · {SEASON_ONE.name} · crowned {SEASON_ONE.galaLabel}
          </p>
          <p>gsr.surf</p>
        </div>
        {operator ? <p className="mt-3">{operator}</p> : null}
        <p className="mt-3">
          GSR™ / Global Surf Rankings™. Independent surf circuit, not affiliated with any league or governing body.
        </p>
      </div>
    </footer>
  );
}
