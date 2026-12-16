import Link from "next/link";
import {
  appointSubRankingKeeperForm,
  decideSubRankingAppealForm,
  markSubRankingMemberForm,
  requestSubRankingAppealForm,
} from "@/app/actions/subranking-removal";
import {
  APPEAL_BUTTON,
  APPEAL_PENDING,
  APPEAL_UPHELD,
  MARK_PHRASE,
  REMOVED_STATE,
  RESTORE_BUTTON,
  REVOKE_RIGHT,
  UPHOLD_BUTTON,
} from "@/lib/subranking-removal-copy";
import type { RemovalPanelView } from "@/lib/subranking-removal";

/**
 * Art. 22 §1–§3 on the sub-ranking page. English only, matching the rest of this page.
 * Joining stays free. The button is the member's mark. The Keeper's decision is stored on the public log.
 */
export function SubrankingRemovalPanel({ view }: { view: RemovalPanelView }) {
  return (
    <section data-testid="subranking-removal" className="mt-8 max-w-2xl border border-line bg-white px-4 py-4">
      <h2 className="font-serif text-2xl">Members</h2>
      {view.fallen ? (
        <div className="mt-3" data-testid="subranking-removed">
          <p className="text-sm leading-relaxed text-ink/80">{REMOVED_STATE}</p>
          {view.fallen.appeal === "none" ? (
            <form action={requestSubRankingAppealForm} className="mt-3 space-y-2" data-testid="subranking-appeal">
              <input type="hidden" name="tag" value={view.tag} />
              <label className="block text-sm text-ink/80" htmlFor="subranking-appeal-note">
                {APPEAL_BUTTON}
                <textarea id="subranking-appeal-note" name="note" maxLength={280} rows={3} className="mt-1 w-full border border-line px-2 py-1" />
              </label>
              <button type="submit" className="border border-line px-2 py-1 text-sm hover:border-ocean">
                {APPEAL_BUTTON}
              </button>
            </form>
          ) : null}
          {view.fallen.appeal === "pending" ? (
            <p className="mt-3 text-sm text-ink/80" data-testid="subranking-appeal-pending">
              {APPEAL_PENDING}
            </p>
          ) : null}
          {view.fallen.appeal === "upheld" ? (
            <p className="mt-3 text-sm text-ink/80" data-testid="subranking-appeal-upheld">
              {APPEAL_UPHELD}
            </p>
          ) : null}
        </div>
      ) : null}
      {view.markingRightRevoked ? (
        <p className="mt-3 text-sm text-ink/80" data-testid="subranking-marking-revoked">
          The Keeper removed your right to mark in this sub-ranking.
        </p>
      ) : null}
      {view.needsWave ? (
        <p className="mt-3 text-sm text-ink/80" data-testid="subranking-needs-wave">
          You need a wave in this sub-ranking before you can mark a member.
        </p>
      ) : null}
      {view.canMark ? (
        <p className="mt-3 text-sm text-ink/70">
          Joining stays free, with no invitation. Mark a member who {MARK_PHRASE}.
        </p>
      ) : null}
      {view.members.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {view.members.map((member) => (
            <li key={member.athleteId} className="flex flex-wrap items-center justify-between gap-2 border border-line px-2 py-2">
              <Link href={`/athlete/${member.slug}`} className="text-ocean">
                {member.displayName}
              </Link>
              {view.canMark ? (
                member.marked ? (
                  <button type="button" disabled className="border border-line px-2 py-1 text-sm text-ink/50" data-testid={`subranking-marked-${member.athleteId}`}>
                    Marked
                  </button>
                ) : (
                  <form action={markSubRankingMemberForm}>
                    <input type="hidden" name="tag" value={view.tag} />
                    <input type="hidden" name="targetId" value={member.athleteId} />
                    <button type="submit" className="border border-line px-2 py-1 text-sm hover:border-ocean" data-testid={`subranking-mark-${member.athleteId}`}>
                      {MARK_PHRASE}
                    </button>
                  </form>
                )
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {view.keeper ? (
        <div className="mt-6 border-t border-line pt-4" data-testid="subranking-keeper">
          <h3 className="font-serif text-xl">Keeper review</h3>
          {view.keeper.appeals.length === 0 ? <p className="mt-2 text-sm text-ink/70">No review is waiting.</p> : null}
          {view.keeper.appeals.map((appeal) => (
            <article key={appeal.athleteId} className="mt-3 border border-line px-3 py-3" data-testid={`subranking-appeal-case-${appeal.athleteId}`}>
              <p className="text-sm">
                <Link href={`/athlete/${appeal.slug}`} className="text-ocean">
                  {appeal.displayName}
                </Link>{" "}
                asked for a review.
              </p>
              {appeal.note ? <p className="mt-2 text-sm text-ink/80">{appeal.note}</p> : null}
              <form action={decideSubRankingAppealForm} className="mt-3 space-y-2">
                <input type="hidden" name="tag" value={view.tag} />
                <input type="hidden" name="athleteId" value={appeal.athleteId} />
                <input type="hidden" name="outcome" value="restore" />
                <ul className="space-y-1">
                  {appeal.markers.map((marker) => (
                    <li key={marker.athleteId}>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="badFaith" value={marker.athleteId} data-testid={`subranking-bad-faith-${marker.athleteId}`} />
                        {REVOKE_RIGHT} from {marker.displayName}
                      </label>
                    </li>
                  ))}
                </ul>
                <button type="submit" className="border border-line px-2 py-1 text-sm hover:border-ocean" data-testid={`subranking-restore-${appeal.athleteId}`}>
                  {RESTORE_BUTTON}
                </button>
              </form>
              <form action={decideSubRankingAppealForm} className="mt-2">
                <input type="hidden" name="tag" value={view.tag} />
                <input type="hidden" name="athleteId" value={appeal.athleteId} />
                <input type="hidden" name="outcome" value="uphold" />
                <button type="submit" className="border border-line px-2 py-1 text-sm hover:border-ocean" data-testid={`subranking-uphold-${appeal.athleteId}`}>
                  {UPHOLD_BUTTON}
                </button>
              </form>
            </article>
          ))}
        </div>
      ) : null}
      {view.canAppoint ? (
        <form action={appointSubRankingKeeperForm} className="mt-4">
          <input type="hidden" name="tag" value={view.tag} />
          <button type="submit" className="border border-line px-2 py-1 text-sm hover:border-ocean" data-testid="subranking-keeper-appoint">
            Appoint me as Keeper
          </button>
        </form>
      ) : null}
    </section>
  );
}
