import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { judgeUser } from "@/lib/judge-user";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";

export default async function JudgeLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  // Shared with the page and the queue in this render (one round trip).
  const user = await judgeUser(session.user.id);
  if (user?.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  return <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>;
}
