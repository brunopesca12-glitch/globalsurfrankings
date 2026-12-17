import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/locale";
import { isJudgeDoorRequest, keepPtPath } from "@/lib/locale-path";

async function requestPath(): Promise<string> {
  try {
    const headerList = await headers();
    return headerList.get("x-gsr-pathname") || headerList.get("next-url") || "";
  } catch {
    return "";
  }
}

export default async function JudgeLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) {
    if (isJudgeDoorRequest(await requestPath())) {
      return <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>;
    }
    return redirectToSignIn(locale);
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true },
  });
  if (user?.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  return <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>;
}
