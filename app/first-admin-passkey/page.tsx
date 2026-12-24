import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { AdminFirstPasskeyEnroll } from "@/components/AdminFirstPasskeyEnroll";
import { lightCard } from "@/components/light-ui";
import { adminFirstPasskeyEnrollmentAllowed } from "@/lib/admin-first-passkey";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = {
  title: "First passkey",
  robots: { index: false, follow: false },
};

export default async function FirstAdminPasskeyPage() {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  if (!adminFirstPasskeyEnrollmentAllowed({ vercelEnv: process.env.VERCEL_ENV, host })) notFound();
  const locale = await getLocale();
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <AdminFirstPasskeyEnroll locale={locale === "pt" ? "pt" : "en"} />
      </div>
    </div>
  );
}
