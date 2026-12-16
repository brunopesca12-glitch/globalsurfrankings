import Link from "next/link";
import { DraftTag } from "@/components/DraftTag";
import { THEMES } from "@/lib/catalogue";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { longDate, SEASON_ONE } from "@/lib/seasons";

const seasonRange = `${longDate(SEASON_ONE.startsOn).replace(/ \d{4}$/, "")} to ${longDate(SEASON_ONE.endsOn)}`;

/** Approved home copy. The list demo is rendered by the page after this block. */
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
              Submit your best wave each week, one per modality.
            </p>
            <Link href={signedIn ? "/enter" : "/sign-up"} className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Submit your wave
            </Link>
          </article>
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Judge</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Each judge inserts one new wave into their own list.
            </p>
            <Link href="/judges" className="mt-4 inline-flex min-h-11 items-center text-ocean">
              Judges
            </Link>
          </article>
          <article className="border border-line bg-white px-4 py-4">
            <h3 className="font-serif text-2xl">Sponsor</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">
              Season One opens without a sponsor. Founding Presenter is the name for whoever presents GSR.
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
            <span className="font-medium text-ink">You submit a wave.</span> Submit your best wave each week, one per
            modality. Submissions close on Friday at 23:59 UTC−03. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC−03. The file is what the camera saw — cut only at the start and end of the ride, with no edits inside the wave, no music,
            no on-screen lettering. The same wave cannot be entered in two modalities.
          </li>
          <li>
            <span className="font-medium text-ink">Each judge inserts one new wave into their own list.</span> The judge does not see the
            surfer&apos;s name and does not judge their own wave.
          </li>
          <li>
            <span className="font-medium text-ink">Every Monday at 12:00 UTC−03, the board is published.</span>{" "}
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
        Submissions close on Friday at 23:59 UTC−03. A wave submitted after that enters the following week. Judging closes on Sunday at 23:59 UTC−03. Boards drop every Monday at 12:00 UTC−03.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">
          Seven modalities, six divisions, men&apos;s and women&apos;s <DraftTag locale="en" className="align-middle" />
        </h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          Season One has seven modalities. Each one is its own championship, every week:
        </p>
        <ul className="mt-4 space-y-3 leading-relaxed text-ink/80">
          {THEMES.map((theme) => (
            <li key={theme.slug}>
              <Link href={`/board/${theme.slug}`} className="text-ocean hover:underline">
                {theme.name}
              </Link>
              {theme.slug === "biggest-paddle-in" ? (
                <span>
                  : the biggest paddled wave, paddle-in only, no tow-in, in all its
                  divisions, only for surfers 18 or older.
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-4 leading-relaxed text-ink/80">
          Each modality has six divisions, men&apos;s and women&apos;s: Open, Masters 40+, 50+, 60+, sub-18 and
          sub-15. Open is for everyone. Masters 40+, 50+ and 60+ are by minimum age, with no upper limit, and the
          athlete may enter any of them whose minimum age they have reached, and chooses. Sub-15 is for athletes aged
          13 and 14, and sub-18 for athletes aged 13 to 17; Open remains open to them. Your age on the date of the
          wave governs. Biggest Paddle-In Wave is open only to athletes 18 or older, so sub-18 and sub-15 do not
          apply there.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Founding Season and age</h2>
        <p className="mt-4 leading-relaxed text-ink/80">
          Anyone who creates a profile in Season One will receive the Founding Season seal. It belongs to the founding
          season: it cannot be transferred, and it will not be issued after the season closes.
        </p>
        <p className="mt-3 leading-relaxed text-ink/80">
          The minimum age on the platform is 13. From 13 to 17, entry is only with a guardian&apos;s acceptance, and
          the profile is protected and private by default. Under-13s cannot open an account in Season One. Biggest
          Paddle-In Wave is open only to surfers 18 or older.
        </p>
      </section>
    </article>
  );
}
