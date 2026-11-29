import type { Metadata } from "next";
import Link from "next/link";
import { acceptInvite, registerFromInvite } from "@/app/actions/invite";
import { BirthDateField } from "@/components/Forms";
import { readMinimumAge, underageMessage } from "@/lib/min-age";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { panelName } from "@/lib/panel";
import type { College } from "@/lib/median";

export const metadata: Metadata = { title: "Judge invite" };

const field = "mt-1 w-full border border-line bg-white px-3 py-3 outline-none focus:border-ocean";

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
        <p className="mt-4 text-ink/75">Ask the desk for a new link.</p>
      </div>
    );
  }

  const session = await auth();
  const minAge = readMinimumAge();
  const label = panelName(invite.college as College);

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Invitation</p>
      <h1 className="mt-3 font-serif text-5xl">Your panel: {label}</h1>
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
        <p className="mt-4 text-sm text-stamp">Biggest Paddle-In Wave is for surfers who are 18 or older.</p>
      ) : null}
      {minAge === 13 && query.error === "guardian" ? (
        <p className="mt-4 text-sm text-stamp">
          Ages 13 to 17 need a guardian&apos;s email, and it has to be different from yours.
        </p>
      ) : null}

      {session?.user?.role === "ADMIN" ? (
        <p className="mt-8 leading-relaxed text-ink/80">
          You are signed in as the desk. Sign out, then open this link again, so the invite seats the guest and not the
          desk.
        </p>
      ) : session?.user ? (
        <form action={acceptInvite} className="mt-8">
          <input type="hidden" name="token" value={token} />
          <button className="min-h-12 w-full bg-ocean px-4 py-3 text-paper" type="submit">
            Join this panel
          </button>
        </form>
      ) : (
        <form action={registerFromInvite} className="mt-8 space-y-4">
          <input type="hidden" name="token" value={token} />
          <label className="block text-sm">
            Nickname
            <input className={field} name="displayName" required minLength={2} autoComplete="nickname" />
            <span className="mt-1 block text-xs text-ink/60">This is the public name. A pseudonym is allowed.</span>
          </label>
          <label className="block text-sm">
            Email
            <input className={field} name="email" type="email" required defaultValue={invite.email ?? ""} readOnly={Boolean(invite.email)} />
          </label>
          <label className="block text-sm">
            Password
            <input className={field} name="password" type="password" required minLength={8} autoComplete="new-password" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              Division (Men / Women)
              <select className={field} name="sex" defaultValue="M">
                <option value="M">Men</option>
                <option value="W">Women</option>
              </select>
            </label>
            <BirthDateField minAge={minAge} />
          </div>
          {minAge === 13 ? (
            <label className="block text-sm">
              Guardian&apos;s email
              <input className={field} name="guardianEmail" type="email" autoComplete="off" />
              <span className="mt-1 block text-xs text-ink/60">
                Required if you are 13 to 17. It must be different from your email. Division is chosen after they accept.
              </span>
            </label>
          ) : null}
          <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" name="terms" required />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="text-ocean">
                Terms of Use
              </Link>
              .
            </span>
          </label>
          <button className="min-h-12 w-full bg-ocean px-4 py-3 text-paper" type="submit">
            Create account and join
          </button>
          <p className="text-sm">
            Already have an account?{" "}
            <Link href={`/sign-in?callbackUrl=/invite/${token}`} className="text-ocean">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
