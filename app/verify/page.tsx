import type { Metadata } from "next";
import Link from "next/link";
import { OpenedBallotList } from "@/components/OpenedBallots";
import { loadOpenedBallots } from "@/lib/public-log/opened-label";
import { VerifyDesk } from "@/components/VerifyDesk";

export const metadata: Metadata = { title: "Verify a receipt" };

export default async function VerifyPage() {
  const openings = await loadOpenedBallots();
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/verdict" className="hover:text-ocean">
          Monday
        </Link>
      </p>
      <h1 className="mt-2 font-serif text-5xl leading-none">Check a vote</h1>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink/80">
        <p>
          A verdict receipt is public. Anyone can recompute it. Nothing here needs an account, and nothing is sent to a
          chain. The public log (<Link href="/audit" className="text-ocean hover:underline">/audit</Link>) holds the sealed blocks, the opened ballots with each judge&apos;s name, and the weekly stamp.
        </p>
        <p>The canonical line, in this order, separated by a vertical bar:</p>
        <p className="break-all border border-line bg-white px-3 py-3 font-mono text-xs">
          voteId|subjectWaveId|otherWaveId|BETTER or WORSE|timestamp|nonce
        </p>
        <p>
          The line has no judge id and no judge code. The nonce is random, stored with the vote, and printed on the
          receipt so you can recompute the hash. Because the person is not in the line, trying names against the hash
          does not work.
        </p>
        <p>
          The vote hash is SHA-256 of that line, as UTF-8, printed in hex. The published hash sorts those hashes, then
          folds them: the parent of two hashes is SHA-256 of <span className="font-mono">left|right</span>. A last hash
          with no partner is paired with itself. An empty week hashes the empty string. Checking the root checks that
          the votes were sealed. It does not name a judge.
        </p>
        <p>Anyone can recompute the hash from that line. Checking the root does not name a judge.</p>
      </div>
      <OpenedBallotList openings={openings} />
      <VerifyDesk />
    </div>
  );
}
