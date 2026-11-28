import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resendGuardianLink } from "@/app/actions/guardian";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Waiting for your guardian", robots: { index: false, follow: false } };

export default async function GuardianWaitingPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const query = await searchParams;
  const session = await auth();
  if (!session?.user) redirect("/sign-in?callbackUrl=/guardian");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, name: true, guardian: { select: { email: true } } },
  });
  if (!user) redirect("/sign-in");
  if (user.accountStatus !== "PENDING_GUARDIAN") redirect("/profile");

  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Account</p>
      <h1 className="mt-2 font-serif text-5xl">Waiting for your guardian</h1>
      <p className="mt-4 leading-relaxed text-ink/80">
        {user.name}, you can sign in. You cannot enter a wave, and you are not on a board, until{" "}
        {user.guardian?.email ?? "your guardian"} accepts. We sent one link to accept and one link to delete the
        account.
      </p>
      {query.sent === "1" ? <p className="mt-4 text-sm text-ocean">A new link was sent to the guardian.</p> : null}
      <form action={resendGuardianLink} className="mt-6">
        <button className="border border-ocean px-4 py-2 text-ocean" type="submit">
          Send the guardian link again
        </button>
      </form>
      <p className="mt-6 text-sm">
        <Link href="/profile" className="text-ocean">
          Check again
        </Link>
      </p>
    </div>
  );
}
