import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DefenseBanner } from "@/components/DefenseBanner";
import { auth } from "@/lib/auth";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) redirect("/sign-in?callbackUrl=/account");
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <DefenseBanner userId={session.user.id} />
    </div>
  );
}
