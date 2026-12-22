import type { Metadata } from "next";
import Link from "next/link";
import { acceptInvite } from "@/app/actions/invite";
import { readMinimumAge, underageMessage } from "@/lib/min-age";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Judge invite" };

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const invite = await prisma.judgeInvite.findUnique({ where: { token } });
  const closed = !invite || invite.acceptedAt != null || (invite.expiresAt != null && invite.expiresAt < new Date());
  if (closed || !invite) {
    return (
      <div className="mx-auto max-w-md px-5 py-16">
        <h1 className="font-serif text-5xl">This invite is closed</h1>
        <p className="mt-4 text-ink/75">Ask for a new link.</p>
      </div>
    );
  }

  const session = await auth();
  const minAge = readMinimumAge();
  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Invitation</p>
      <h1 className="mt-3 font-serif text-5xl">Judges place each wave in a list.</h1>
      <p className="mt-4 leading-relaxed text-ink/80">
        You&apos;ll place waves the same way everyone else does. Names stay hidden.
      </p>
      {query.error === "exists" ? (
        <p className="mt-4 text-sm text-stamp">That email already has an account. Sign in, then open this link again.</p>
      ) : null}
      {query.error === "1" ? <p className="mt-4 text-sm text-stamp">The invite could not be accepted.</p> : null}
      {query.error === "terms" ? (
        <p className="mt-4 text-sm text-stamp">Tick the box to agree to the Terms of Use.</p>
      ) : null}
      {query.error === "age" ? (
        <p className="mt-4 text-sm text-stamp">{underageMessage(minAge)}</p>
      ) : null}
      {query.error === "bigwave" ? (
        <p className="mt-4 text-sm text-stamp">Big Wave Paddle-In is for surfers who are 18 or older.</p>
      ) : null}
      {minAge === 13 && query.error === "guardian" ? (
        <p className="mt-4 text-sm text-stamp">
          Ages 13 to 17 need a guardian&apos;s email, and it has to be different from yours.
        </p>
      ) : null}

      {session?.user?.role === "ADMIN" ? (
        <p className="mt-8 leading-relaxed text-ink/80">
          You are signed in as an operator. Sign out, then open this link again, so the invite is for the guest.
        </p>
      ) : session?.user ? (
        <form action={acceptInvite} className="mt-8">
          <input type="hidden" name="token" value={token} />
          <button className="min-h-12 w-full bg-ocean px-4 py-3 text-paper" type="submit">
            Accept the invite
          </button>
        </form>
      ) : (
        <div className="mt-8 space-y-4">
          <p className="leading-relaxed text-ink/80">
            Sign in with Google, Apple, or a passkey, then open this invite again. There is no platform password.
          </p>
          <Link href={`/sign-in?callbackUrl=/invite/${token}`} className="inline-flex min-h-12 w-full items-center justify-center bg-ocean px-4 py-3 text-paper">
            Sign in to accept
          </Link>
        </div>
      )}
    </div>
  );
}
