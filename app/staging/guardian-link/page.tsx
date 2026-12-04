import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { publicOrigin } from "@/lib/auth-redirect";
import { prisma } from "@/lib/db";
import { guardianLocaleUrl } from "@/lib/guardian";
import { issueGuardianLinks } from "@/lib/guardian-links";
import { STAGING_GUARDIAN_BANNER, guardianLinkEligibility, stagingQaOpen } from "@/lib/staging-qa";

/**
 * Staging-only QA page (branch staging, never main). It stands in for the
 * guardian email, which is off on staging. It sits behind the site gate like
 * every page, answers 404 unless all locks in lib/staging-qa.ts hold, and shows
 * links only to the signed-in account itself while it is PENDING_GUARDIAN.
 * The links are rendered into this response only: no console output, no
 * EmailOutbox row, no file. Each visit issues fresh links (old unused accept
 * and delete links stop working), the same as "resend" in app/actions/guardian.ts.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = { title: "Staging guardian link", robots: { index: false, follow: false } };

const NOT_ELIGIBLE: Record<string, string> = {
  "signed-out": "Sign in with the minor's account first. / Entre primeiro com a conta do menor.",
  "not-pending": "This account is not waiting for a guardian. / Esta conta não está aguardando o responsável.",
  "no-guardian": "This account has no guardian on file. / Esta conta não tem responsável cadastrado.",
};

export default async function StagingGuardianLinkPage() {
  if (!stagingQaOpen(process.env)) notFound();

  const session = await auth();
  const account = session?.user
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, accountStatus: true, guardian: { select: { id: true } } },
      })
    : null;
  const eligibility = guardianLinkEligibility(
    account ? { accountStatus: account.accountStatus, hasGuardian: Boolean(account.guardian) } : null,
  );

  let links: { label: string; en: string; pt: string }[] = [];
  if (eligibility === "eligible" && account) {
    const headerList = await headers();
    const origin = publicOrigin({
      forwardedHost: headerList.get("x-forwarded-host"),
      forwardedProto: headerList.get("x-forwarded-proto"),
      host: headerList.get("host"),
      fallbackOrigin: process.env.AUTH_URL || "https://staging.gsr.surf",
    });
    const issued = await issueGuardianLinks(account.id, origin);
    links = [
      { label: "Accept / Aceitar", en: guardianLocaleUrl(issued.acceptUrl, "en"), pt: guardianLocaleUrl(issued.acceptUrl, "pt") },
      { label: "Manage / Gerenciar", en: guardianLocaleUrl(issued.manageUrl, "en"), pt: guardianLocaleUrl(issued.manageUrl, "pt") },
      { label: "Delete / Apagar", en: guardianLocaleUrl(issued.deleteUrl, "en"), pt: guardianLocaleUrl(issued.deleteUrl, "pt") },
    ];
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <p role="note" className="rounded border border-amber-500 bg-amber-50 px-4 py-3 font-semibold">
        {STAGING_GUARDIAN_BANNER}
      </p>
      <h1 className="mt-8 font-serif text-4xl">Guardian links (staging)</h1>
      {eligibility !== "eligible" ? (
        <p className="mt-4">{NOT_ELIGIBLE[eligibility]}</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {links.map((link) => (
            <li key={link.label}>
              <p className="font-semibold">{link.label}</p>
              <p>
                <a className="underline" href={link.en} rel="noreferrer">
                  EN
                </a>{" "}
                ·{" "}
                <a className="underline" href={link.pt} rel="noreferrer">
                  PT
                </a>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
