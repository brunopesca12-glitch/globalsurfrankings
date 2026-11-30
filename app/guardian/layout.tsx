import { refuseClosedGuardian } from "@/lib/guardian-gate";

/** The pages stay in the tree. At a minimum age of 18 they are not served. */
export default function GuardianLayout({ children }: { children: React.ReactNode }) {
  refuseClosedGuardian();
  return children;
}
