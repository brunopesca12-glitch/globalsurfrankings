import Link from "next/link";
import { FOOTER_LINKS, operatorName } from "@/lib/public-site";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;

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
        <p className="mt-4">
          GSR · Global Surf Rankings · {SEASON_ONE.name} · {seasonRange}
        </p>
        <p className="mt-2">Boards drop every Monday at 12:00, Brasília time.</p>
        <p className="mt-2">
          GSR is not affiliated with, endorsed by, or sponsored by any other surfing circuit, league, or brand.
        </p>
        <p className="mt-2">gsr.surf</p>
        {operator ? <p className="mt-3">{operator}</p> : null}
      </div>
    </footer>
  );
}
