import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrivacyRequestForm } from "@/components/PrivacyRequestForm";
import { auth } from "@/lib/auth";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in?callbackUrl=/account");
  const locale = await getLocale();
  const t = copy(locale);
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <h1 className="font-serif text-5xl">{t.yourData}</h1>
      <p className="mt-2 text-sm text-ink/70">{t.yourDataBody}</p>
      <PrivacyRequestForm locale={locale} />
    </div>
  );
}
