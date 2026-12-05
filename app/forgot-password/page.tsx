import type { Metadata } from "next";
import { ForgotPasswordScreen } from "@/components/PasswordScreens";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const t = copy(await getLocale());
  return { title: t.forgot };
}

export default async function ForgotPasswordPage() {
  return <ForgotPasswordScreen locale={await getLocale()} />;
}
