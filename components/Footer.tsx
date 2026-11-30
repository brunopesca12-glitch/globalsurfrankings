import Link from "next/link";
import { SEASON_ONE } from "@/lib/seasons";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-ink/70">
        <p>
          GSR · {SEASON_ONE.name} · crowned {SEASON_ONE.galaLabel}
        </p>
        <p className="flex gap-4">
          <Link href="/about" className="hover:text-ocean">
            About
          </Link>
          <Link href="/rules" className="hover:text-ocean">
            Rules
          </Link>
          <Link href="/terms" className="hover:text-ocean">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-ocean">
            Privacy
          </Link>
        </p>
        <p>GlobalSurfRankings.com</p>
      </div>
    </footer>
  );
}
