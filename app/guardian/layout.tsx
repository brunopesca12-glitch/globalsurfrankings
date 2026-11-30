import { notFound } from "next/navigation";
import { guardiansOpen, readMinimumAge } from "@/lib/min-age";

/** The pages stay in the tree. At a minimum age of 18 they are not served. */
export default function GuardianLayout({ children }: { children: React.ReactNode }) {
  if (!guardiansOpen(readMinimumAge())) notFound();
  return children;
}
