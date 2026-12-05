"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { bandNeedsGuardian } from "@/lib/age";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";
import { athleteAccess } from "@/lib/minor-privacy";
import { adultTermsAcceptance, termsBoxChecked, termsCoverEntry } from "@/lib/legal";

export type TermsAcceptState = { error: string | null };

function formLocale(formData: FormData): Locale {
  return formData.get("locale") === "pt" ? "pt" : "en";
}

/**
 * An existing adult whose stored termsVersion is behind TERMS_VERSION
 * accepts the current Terms, then can submit a wave.
 * Minors do not accept on the account; the guardian does.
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
    select: {
      accountStatus: true,
      signedUpMinor: true,
      publicOptIn: true,
      birthDate: true,
      termsVersion: true,
      athlete: { select: { birthDate: true } },
    },
  });
  if (!account) {
    return { error: locale === "pt" ? "Entre para aceitar os Termos." : "Sign in to accept the Terms." };
  }
  if (account.accountStatus === "PENDING_GUARDIAN") {
    return {
      error:
        locale === "pt"
          ? "Seu responsável aceita os Termos desta conta."
          : "Your guardian accepts the Terms for this account.",
    };
  }
  const birthDate = account.athlete?.birthDate ?? account.birthDate;
  if (birthDate) {
    const access = athleteAccess({
      birthDate,
      accountStatus: account.accountStatus,
      signedUpMinor: account.signedUpMinor,
      publicOptIn: account.publicOptIn,
    });
    if (access.band != null && bandNeedsGuardian(access.band)) {
      return {
        error:
          locale === "pt"
            ? "Seu responsável aceita os Termos desta conta."
            : "Your guardian accepts the Terms for this account.",
      };
    }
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
