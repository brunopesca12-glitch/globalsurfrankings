import type { Metadata } from "next";
import { redirectToSignIn, redirectKeepingLocale } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Profile", robots: { index: false, follow: false } };

/** Guardian waiting is closed. A signed-in account goes to the profile. */
export default async function GuardianWaitingPage() {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale, "/profile");
  return redirectKeepingLocale("/profile", locale);
}
