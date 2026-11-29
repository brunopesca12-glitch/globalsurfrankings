import Link from "next/link";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;

const modalities = [
  { href: "/board/best-tube", name: "Tube" },
  { href: "/board/best-aerial", name: "Aerial" },
  { href: "/board/biggest-paddle-in", name: "Big wave" },
  { href: "/board/best-small-wave", name: "Small wave" },
  { href: "/board/frontside", name: "Frontside" },
  { href: "/board/backside", name: "Backside" },
  { href: "/board/wave-pool", name: "Wave pool" },
] as const;

/** Approved home copy. The duel is rendered by the page after this block. */
export function HomeExplainer({ signedIn }: { signedIn: boolean }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <h1 className="font-serif text-4xl leading-tight md:text-6xl">{WHAT_IS_GSR.title}</h1>
      <p className="mt-6 text-lg leading-relaxed text-ink/80">
        For surfers aged 13 and up, at any beach or wave pool. Season One runs from {seasonRange}: entering and
        submitting your wave is free.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Three doors</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Surfer</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Film the wave from your week and enter the world ranking. One wave per week, in each modality.
            </p>
            <Link href={signedIn ? "/enter" : "/sign-up"} className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Submit your wave
            </Link>
          </article>
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Judge</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Judges compare the waves, blind. If you want to judge, apply.
            </p>
            <Link href="/judges" className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Apply
            </Link>
          </article>
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Sponsor</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Season One opens without a sponsor. The league&apos;s presentation seat is called Founding Presenter.
            </p>
            <Link href="/sponsors" className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Learn about the Founding Presenter
            </Link>
          </article>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">How it works</h2>
        <ol className="mt-4 list-decimal space-y-4 pl-5 leading-relaxed text-ink/80">
          <li>
            <span className="font-medium text-ink">You submit a wave.</span> One per week, in each modality. The file
            is what the camera saw — no cuts, no music, no on-screen lettering. The same wave cannot be entered in two
            modalities, and the wave has to have been ridden in that week. The competition week runs in UTC: in Brazil,
            from Sunday at 21:00 to the following Sunday at 20:59.
          </li>
          <li>
            <span className="font-medium text-ink">Judges compare the waves, blind.</span> A wave does not receive a
            score: it receives a place. The judge does not see the surfer&apos;s name and does not judge their own wave.
            Anyone who submits a wave in the week also compares other waves from that week. The entry joins the board
            when that week&apos;s queue is complete.
          </li>
          <li>
            <span className="font-medium text-ink">Every Monday at 12:00, Brasília time, the board is published.</span>{" "}
            That is the week&apos;s verdict, in each modality and each division.
          </li>
          <li>
            <span className="font-medium text-ink">Your ten best results of the season make the ranking.</span> A bad
            week does not punish you. When the season closes, on {longDate(SEASON_ONE.endsOn)}, the Season One titles
            are awarded.
          </li>
        </ol>
      </section>

      <p className="mt-12 border border-line bg-foam px-4 py-4 text-lg leading-relaxed">
        The competition week runs in UTC: in Brazil, from Sunday at 21:00 to the following Sunday at 20:59. Boards drop
        every Monday at 12:00, Brasília time.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Seven modalities, four divisions</h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          Season One has seven modalities. Each one is its own championship, every week:
        </p>
        <ul className="mt-4 space-y-3 leading-relaxed text-ink/80">
          {modalities.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="text-ocean hover:underline">
                {item.name}
              </Link>
              {item.name === "Big wave" ? (
                <span>
                  {" "}
                  — <em>Biggest Paddle-In Wave</em>: a single category (the biggest paddled wave), paddle-in only, no
                  tow-in; contested in all four divisions, only for surfers 18 or older.
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-4 leading-relaxed text-ink/80">
          There are four divisions in each modality, including Big Wave: Men&apos;s Open, Women&apos;s Open, Men&apos;s
          Masters 40+, and Women&apos;s Masters 40+. Open is open from age 13 — that minimum is an access rule, not a
          division — except Big Wave, which is 18+ only. Masters 40+ is the only age division.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Founding Season and age</h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          Anyone who creates a profile in Season One receives the Founding Season seal. It belongs to the founding
          season: it cannot be transferred, and it is not issued after the season closes.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          The minimum age on the platform is 13. From 13 to 17, entry is only with a guardian&apos;s acceptance, and
          the profile is protected and private by default. Under-13s cannot open an account in Season One. Biggest
          Paddle-In Wave is open only to surfers 18 or older: surfers aged 13 to 17 enter up to six modalities, not
          seven.
        </p>
      </section>
    </article>
  );
}
