import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CompleteProfileForm } from "@/components/Forms";
import { PasskeyButtons } from "@/components/AccessButtons";
import { ProfilePanel } from "@/components/owner/ProfilePanel";
import { auth } from "@/lib/auth";
import { getAthleteByUser } from "@/lib/data";
import { athleteAccess } from "@/lib/minor-privacy";
import { prisma } from "@/lib/db";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { profileAsks } from "@/lib/profile-asks";
import { redirectToSignIn } from "@/lib/sign-in-redirect";

export const metadata: Metadata = { title: "Profile" };

/** Owner edit form. The public athlete page is the card only (GD-108). */
export default async function ProfilePage() {
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user) return redirectToSignIn(locale);
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, birthDate: true, role: true, signedUpMinor: true, publicOptIn: true },
  });
  if (!account) return redirectToSignIn(locale);
  if (account.accountStatus === "PENDING_GUARDIAN") redirect(keepPtPath("/guardian", locale));
  const t = copy(locale);
  const athlete = await getAthleteByUser(session.user.id);

  if (!athlete) {
    if (account?.role !== "ADMIN" && account?.birthDate) {
      const missing = profileAsks({ sex: null, country: null });
      const finishing = athleteAccess({
        birthDate: account.birthDate,
        accountStatus: "ACTIVE",
        signedUpMinor: account.signedUpMinor,
        publicOptIn: account.publicOptIn,
      });
      return (
        <div className="mx-auto max-w-xl px-5 py-12">
          <h1 className="font-serif text-5xl">{t.finishProfile}</h1>
          <p className="mt-4 text-ink/75">{t.finishProfileBody}</p>
          <div className="mt-8">
            <CompleteProfileForm
              locale={locale}
              askSex={missing.sex}
              askCountry={finishing.publicProfile && missing.country}
              privateProfile={!finishing.publicProfile}
            />
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="font-serif text-5xl">{t.houseTitle}</h1>
        <p className="mt-4 text-ink/75">{t.houseBody}</p>
        <div className="mt-8 max-w-sm">
          <PasskeyButtons locale={locale === "pt" ? "pt" : "en"} mode="register" afterRegister={locale === "pt" ? "/pt/profile" : "/profile"} />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <ProfilePanel locale={locale} session={{ user: { id: session.user.id!, role: session.user.role } }} account={account} athlete={athlete} />
    </div>
  );
}
