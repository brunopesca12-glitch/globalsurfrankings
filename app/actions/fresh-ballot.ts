"use server";

import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { requireAdminPasskey } from "@/lib/admin-session";
import { openFreshComparison } from "@/lib/fresh-ballot";

export async function openFreshBallot(formData: FormData) {
  const session = await requireAdminPasskey();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const email = String(formData.get("email") ?? "");
  const result = await openFreshComparison(email);
  if (!result.ok) redirect(`/admin/judge?error=ballot&reason=${result.reason}`);
  redirect(
    `/admin/judge?fresh=${result.created}&event=${encodeURIComponent(result.event)}&edition=${encodeURIComponent(result.edition)}`,
  );
}
