"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { adultTermsAcceptance, termsBoxChecked, termsCoverEntry } from "@/lib/legal";

export type TermsAcceptState = { error: string | null };

function formLocale(formData: FormData): Locale {
  return formData.get("locale") === "pt" ? "pt" : "en";
}

/**
 * An existing account whose stored termsVersion is behind TERMS_VERSION
 * accepts the current Terms, then can submit a wave.
 * A minor accepts on the account, the same way an adult does.
 */
export async function acceptCurrentTerms(
  _prev: TermsAcceptState,
  formData: FormData,
): Promise<TermsAcceptState> {
  const locale = formLocale(formData);
  const t = copy(locale);
  const session = await auth();
  if (!session?.user) {
    return { error: locale === "pt" ? "Entre para aceitar os Termos." : "Sign in to accept the Terms." };
  }
  if (!termsBoxChecked(formData.get("terms"))) return { error: t.signupTerms };

  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { termsVersion: true },
  });
  if (!account) {
    return { error: locale === "pt" ? "Entre para aceitar os Termos." : "Sign in to accept the Terms." };
  }

  if (!termsCoverEntry(account.termsVersion)) {
    await prisma.user.update({
      where: { id: session.user.id },
      data: adultTermsAcceptance(),
    });
  }

  revalidatePath(keepPtPath("/enter", locale));
  redirect(keepPtPath("/enter", locale));
}
