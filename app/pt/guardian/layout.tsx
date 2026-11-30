import { refuseClosedGuardian } from "@/lib/guardian-gate";

/**
 * app/pt/guardian is not inside app/guardian, so it does not inherit that layout.
 * The same floor applies, and it runs before the page can redirect to sign-in.
 */
export default function PortugueseGuardianLayout({ children }: { children: React.ReactNode }) {
  refuseClosedGuardian();
  return children;
}
