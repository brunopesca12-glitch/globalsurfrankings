import { notFound } from "next/navigation";
import { guardiansOpen, readMinimumAge } from "@/lib/min-age";

/**
 * app/pt/guardian is not inside app/guardian, so it does not inherit that layout.
 * The same floor applies: at 18 these pages are not served.
 */
export default function PortugueseGuardianLayout({ children }: { children: React.ReactNode }) {
  if (!guardiansOpen(readMinimumAge())) notFound();
  return children;
}
