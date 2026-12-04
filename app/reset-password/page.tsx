import type { Metadata } from "next";
import { ResetPasswordScreen } from "@/components/PasswordScreens";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const t = copy(await getLocale());
  return { title: t.resetTitle };
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const query = await searchParams;
  const token = query.token?.trim() ?? "";
  return <ResetPasswordScreen locale={await getLocale()} token={token} />;
}
