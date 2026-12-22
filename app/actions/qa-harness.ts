"use server";

import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { parseDateOnly } from "@/lib/category";
import { prisma } from "@/lib/db";
import { assertQaHarness } from "@/lib/qa-clock";

/** Preview and local only. Sets a date of birth without the desk age plan. */
export async function qaOverrideBirthDate(formData: FormData) {
  assertQaHarness();
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN" || session.user.amr !== "passkey") return redirectToSignIn(await getLocale());
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const birth = String(formData.get("birthDate") ?? "");
  if (!email || !parseDateOnly(birth)) redirect("/admin/privacy?saved=qa");
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, athlete: { select: { id: true } } },
  });
  if (!user) redirect("/admin/privacy?saved=qa");
  const birthDate = new Date(`${birth}T00:00:00.000Z`);
  await prisma.user.update({ where: { id: user.id }, data: { birthDate } });
  if (user.athlete) await prisma.athlete.update({ where: { id: user.athlete.id }, data: { birthDate } });
  redirect("/admin/privacy?saved=qa");
}
