import { headers } from "next/headers";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { auth } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { isJudgeDoorRequest } from "@/lib/locale-path";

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
  return <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>;
}
