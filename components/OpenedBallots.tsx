export type OpenedBallotRow = { id: string; judge: string; ballot: string; commitment: string };

/** Opened ballots: the judge's name, or the minor's code, and the full ballot. */
export function OpenedBallotList({
  openings,
  locale = "en",
}: {
  openings: readonly OpenedBallotRow[];
  locale?: "en" | "pt";
}) {
  if (openings.length === 0) return null;
  return (
    <section className="mt-8" data-testid="opened-ballots">
      <h2 className="font-serif text-2xl">{locale === "pt" ? "Cédulas abertas" : "Opened ballots"}</h2>
      <ul className="mt-3 space-y-3">
        {openings.map((opening) => (
          <li key={opening.commitment} className="border border-line bg-white px-3 py-3 text-sm" data-testid="opened-ballot">
            <p className="font-serif text-xl" data-testid="opened-ballot-judge">
              {opening.judge}
            </p>
            <pre className="mt-2 whitespace-pre-wrap break-all font-mono text-xs text-ink/80" data-testid="opened-ballot-content">
              {opening.ballot}
            </pre>
          </li>
        ))}
      </ul>
    </section>
  );
}
