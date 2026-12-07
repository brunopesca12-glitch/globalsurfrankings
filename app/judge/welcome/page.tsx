import { redirect } from "next/navigation";
import { judgeHomeRedirect } from "@/lib/judge-home-redirect";
import { getLocale } from "@/lib/locale";

/**
 * The welcome screen no longer blocks. Old links, invite redirects and bookmarks land on
 * the ballot, which shows the intro as one dismissible line (components/JudgeIntro.tsx).
 */
export default async function WelcomePage() {
  redirect(judgeHomeRedirect(await getLocale()));
}
