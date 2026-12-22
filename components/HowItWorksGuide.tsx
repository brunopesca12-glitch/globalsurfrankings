import Image from "next/image";
import Link from "next/link";
import { HOME_VIDEOS, YouTubeEmbed } from "@/components/YouTubeEmbed";
import { OCEAN_THEMES, POOL_THEMES, weightLabel, type ThemeDefinition } from "@/lib/catalogue";
import { LEADERBOARD_TITLE } from "@/lib/desktop-leaderboard";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { mondayCount, SEASON_ONE } from "@/lib/seasons";

const WRAP = "mx-auto max-w-[1200px] px-5 md:px-10";
const KICKER = "text-[13px] font-bold uppercase tracking-[0.22em] text-ocean";
const TITLE = "mt-2 font-serif text-[40px] leading-none md:text-[52px]";
const SUB = "mt-3.5 max-w-[820px] text-[19px] leading-relaxed text-[#3a444a]";
const SHOT = "overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_1px_2px_rgba(0,0,0,.04)]";
const CAP = "mt-2 text-[13.5px] text-[#59636a]";
const BTN = "inline-block rounded-lg border border-ink bg-white px-4 py-2 text-[15px] font-bold text-ink no-underline";
const LIME = "inline-block rounded-lg border border-[#b6f23f] bg-[#c3ff52] px-4 py-2 text-[15px] font-bold text-ink no-underline";

const TOC = [
  ["1", "The week", "#week"],
  ["6", "Global Surfer of the Year", "#global"],
  ["2", "Four steps", "#steps"],
  ["7", "Divisions", "#divisions"],
  ["3", "A place, not a score", "#place"],
  ["8", "Who judges", "#judges"],
  ["4", "17 modalities", "#modalities"],
  ["9", "Spots & Crews", "#subrankings"],
  ["5", "One wave, one modality", "#one"],
  ["10", "Watch", "#watch"],
] as const;

function weightClass(weight: ThemeDefinition["weight"]): string {
  if (weight === 1.25) return "bg-[#c8ff3d]";
  if (weight === 0.75) return "bg-[#e3ecf8] text-[#1d4c9c]";
  return "bg-[#eef1f2]";
}

function oneLiner(theme: ThemeDefinition): string {
  return theme.oneLiner.replace(/\s*18\+\.\s*$/, "");
}

function Shot({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  return (
    <div className={SHOT}>
      {/* Exact uploaded bytes, served as static files. Never mirrored or flipped. */}
      <Image src={src} alt={alt} width={width} height={height} className="block h-auto w-full" />
    </div>
  );
}

function ModalityCard({ theme }: { theme: ThemeDefinition }) {
  return (
    <article className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-[23px] leading-[1.05]">
          {theme.name}
          {theme.adultOnly ? (
            <span className="ml-1.5 inline-block rounded-md border border-[#f0c39c] bg-[#fff0e0] px-1.5 py-px align-[3px] text-[12px] font-bold text-[#a4440a]">
              18+
            </span>
          ) : null}
        </h3>
        <span className={`whitespace-nowrap rounded-lg px-2 py-0.5 font-serif text-[22px] ${weightClass(theme.weight)}`}>
          {weightLabel(theme.weight)}
        </span>
      </div>
      <p className="text-[14.5px] text-[#3a444a]">{oneLiner(theme)}</p>
    </article>
  );
}

export function HowItWorksGuide({ signedIn }: { signedIn: boolean }) {
  const submitHref = signedIn ? "/enter" : "/judge?intent=submit";
  const weeks = mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn);
  const divisions = rankingDivisions("en");

  return (
    <article data-testid="how-it-works-guide">
      <section className="bg-ocean text-white">
        <div className={`${WRAP} grid items-center gap-12 py-16 md:grid-cols-[1.25fr_1fr] md:py-16`}>
          <div>
            <p className="text-[13px] uppercase tracking-[0.26em] text-[#e3f3c4]">
              How it works · Season One · 1 January – 31 October 2027
            </p>
            <h1 className="mt-4 font-serif text-[56px] leading-[0.92] md:text-[92px]">The best wave wins.</h1>
            <p className="mt-6 max-w-[620px] text-[20px] leading-relaxed text-[#f1f7e6]">
              You film your wave, you enter it in one modality, and judges place it in a list. No scores, no panel in a
              tower. Every Monday at 12:00 UTC the ranking comes out. Entry is free.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/" className="inline-block rounded-lg border border-white bg-white px-4 py-2 text-[15px] font-bold text-ocean no-underline">
                See the rankings
              </Link>
              <Link href={submitHref} className="inline-block rounded-lg border border-white/50 bg-transparent px-4 py-2 text-[15px] font-bold text-white no-underline">
                Submit your wave
              </Link>
            </div>
          </div>
          <nav className="rounded-2xl bg-white p-6 text-ink" aria-label="On this page">
            <h2 className="mb-2.5 font-serif text-[24px]">On this page</h2>
            <ol className="grid grid-cols-1 gap-x-4 gap-y-1.5 text-[15px] sm:grid-cols-2">
              {TOC.map(([n, label, href]) => (
                <li key={href} className="flex items-baseline gap-2">
                  <b className="min-w-5 font-serif text-[18px] text-ocean">{n}</b>
                  <a href={href} className="text-ink no-underline hover:text-ocean">
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </section>

      <section id="week" className="border-b border-line py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>1 · The week</p>
          <h2 className={TITLE}>Every week is a full contest.</h2>
          <p className={SUB}>Waves come in until Friday night. Judges place them over the weekend. The ranking comes out on Monday.</p>
          <div className="mt-9 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {[
              ["MON", "Week opens. New waves can be submitted.", "sub"],
              ["TUE", "", "sub"],
              ["WED", "", "sub"],
              ["THU", "", "sub"],
              ["FRI", "Submissions close 23:59 UTC", "sub"],
              ["SAT", "Judging continues.", "jud"],
              ["SUN", "Judging closes 23:59 UTC", "jud"],
            ].map(([day, note, kind]) => (
              <div
                key={day}
                className={`min-h-[150px] rounded-xl border p-3 ${
                  kind === "jud" ? "border-line bg-[#eef1f2]" : "border-[#c9e88a] bg-[#f3fbe2]"
                }`}
              >
                <div className="font-serif text-[26px]">{day}</div>
                {note ? <small className="mt-1.5 block text-[13px] text-[#59636a]">{note}</small> : null}
              </div>
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 text-center text-[14px] font-bold sm:grid-cols-[5fr_2fr_1.6fr]">
            <div className="rounded-lg bg-[#f3fbe2] px-2 py-1.5">Submit</div>
            <div className="rounded-lg bg-[#eef1f2] px-2 py-1.5">Judge</div>
            <div className="whitespace-nowrap rounded-lg bg-[#c8ff3d] px-2 py-1.5">Next MON · Ranking 12:00 UTC</div>
          </div>
          <div className="mt-4 flex flex-wrap gap-5 text-[14.5px] text-[#3a444a]">
            <span>
              <i className="mr-1.5 inline-block h-3 w-3 rounded-sm border border-black/10 bg-[#f3fbe2] align-[-1px]" />
              Submit
            </span>
            <span>
              <i className="mr-1.5 inline-block h-3 w-3 rounded-sm border border-black/10 bg-[#eef1f2] align-[-1px]" />
              Judge
            </span>
            <span>
              <i className="mr-1.5 inline-block h-3 w-3 rounded-sm border border-black/10 bg-[#c8ff3d] align-[-1px]" />
              Ranking
            </span>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[14px] border border-line border-t-[5px] border-t-[#c8ff3d] bg-white p-5">
              <b className="block font-serif text-[26px]">Friday · 23:59 UTC</b>
              <span className="text-[#3a444a]">Submissions close. A wave sent after that enters the following week.</span>
            </div>
            <div className="rounded-[14px] border border-line border-t-[5px] border-t-[#c8ff3d] bg-white p-5">
              <b className="block font-serif text-[26px]">Sunday · 23:59 UTC</b>
              <span className="text-[#3a444a]">Judging closes. A placement can be changed until then; after that it is final.</span>
            </div>
            <div className="rounded-[14px] border border-line border-t-[5px] border-t-[#c8ff3d] bg-white p-5">
              <b className="block font-serif text-[26px]">Monday · 12:00 UTC</b>
              <span className="text-[#3a444a]">The ranking comes out: weekly results, season tables and Global Surfer of the Year.</span>
            </div>
          </div>
        </div>
      </section>

      <section id="steps" className="border-b border-line bg-foam py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>2 · Four steps</p>
          <h2 className={TITLE}>From your wave to the ranking.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["1", "Judge", "Place other surfers' waves in your own list. Every 3 placements you seal earn 1 entry, banked across the season. To be judged, you must judge."],
              ["2", "Submit", "Send the raw file of your wave, filmed from its beginning to its end. Choose one modality. One wave per week in each modality. Free."],
              ["3", "Monday, 12:00 UTC", "All the judges' lists together make the ranking. Your best 10 weeks in each modality count for the season."],
              ["4", "Your wave goes out", "Once ranked, download your wave enveloped and post it. No brand ever touches the surfer's footage."],
            ].map(([n, title, body]) => (
              <div key={n} className="rounded-[14px] border border-line bg-white p-[18px]">
                <div className="font-serif text-[44px] leading-none text-ocean">{n}</div>
                <h3 className="mt-1.5 font-serif text-[24px]">{title}</h3>
                <p className="mt-1.5 text-[15.5px] text-[#3a444a]">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="place" className="border-b border-line py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>3 · How a wave is judged</p>
          <div className="mt-2 grid items-center gap-7 md:grid-cols-2">
            <div>
              <h2 className={TITLE}>A wave receives a place, not a score.</h2>
              <p className={SUB}>
                Each judge inserts one new wave into their own ordered list: better waves on top. Before the place is
                confirmed, the judge compares the new wave side by side with its neighbours, watching each wave in full.
              </p>
            </div>
            <blockquote className="border-l-4 border-[#c8ff3d] py-1.5 pl-5 font-serif text-[32px] leading-[1.1] uppercase md:text-[38px]">
              “A wave does not receive a score. It receives a place.”
            </blockquote>
          </div>
          <div className="mt-9 grid gap-7 md:grid-cols-2">
            <figure className="relative">
              <span className="absolute -left-3 -top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-[#c8ff3d] font-serif text-[20px]">
                1
              </span>
              <Shot
                src="/how-it-works/live-judge-1-place-pool-tube.png"
                alt="Staging judging screen, Pool Tube: new wave on the left, the judge's list on the right"
                width={1440}
                height={770}
              />
              <figcaption className={CAP}>
                <b>Watch and pick a place.</b> The new wave plays on the left; the judge&apos;s own list is on the right.
                “Place here” marks where it goes.
              </figcaption>
            </figure>
            <figure className="relative">
              <span className="absolute -left-3 -top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-[#c8ff3d] font-serif text-[20px]">
                2
              </span>
              <Shot
                src="/how-it-works/live-judge-2-picked-place-pool-tube.png"
                alt="Staging judging screen, Pool Tube: the place is picked, NEW WAVE GOES HERE becomes #2, Compare with #1"
                width={1440}
                height={770}
              />
              <figcaption className={CAP}>
                <b>The place is picked.</b> “New wave goes here · becomes #2” marks the chosen place, and the judge goes
                on with “Compare with #1”.
              </figcaption>
            </figure>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["1", "Pick a place.", "The judge watches the new wave and picks where it goes in their own list."],
              ["2", "Compare with the neighbours.", "The new wave is compared in pairs with the wave just above and the wave just below, both watched in full. The answers must match the chosen place."],
              ["3", "Confirm the place.", "When the comparisons agree, the judge confirms. The place is sealed and enters Monday's result."],
            ].map(([n, title, body]) => (
              <div key={n} className="flex items-start gap-3.5 rounded-[14px] border border-line bg-white px-5 py-[18px] text-[15px] text-[#3a444a]">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-[#c8ff3d] font-serif text-[18px] text-ink">
                  {n}
                </span>
                <div>
                  <b>{title}</b> {body}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "No judge sees the surfer's name.",
              "No one judges their own ranking.",
              "At least 3 different judges must place a wave before it is ranked.",
              "Report this wave → “Doesn't fit this modality”. A human review takes the wave out of that modality.",
            ].map((line) => (
              <div key={line} className="rounded-xl border border-line bg-white px-3.5 py-3 text-[15px]">
                <b>{line}</b>
              </div>
            ))}
          </div>
          <p className="mt-2 inline-block rounded-lg border border-[#ecd98a] bg-[#fff8dc] px-2.5 py-1.5 text-[13px] text-[#8a6d00]">
            Screens captured on staging, signed in as a staging test judge: Pool Tube · Men&apos;s Open, one of the 17
            modalities, with its one-liner.
          </p>
        </div>
      </section>

      <section id="modalities" className="border-b border-line bg-foam py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>4 · Modalities</p>
          <h2 className={TITLE}>Seventeen modalities: 13 Ocean + 4 Pool.</h2>
          <p className={SUB}>
            Each modality is its own tournament, with its own weekly ranking, season table and title. The menu on the
            leaderboard starts with Global Surfer of the Year, then the 13 Ocean modalities, then the 4 Pool modalities.
          </p>
          <figure className="mt-7">
            <div className={`${SHOT} p-4`}>
              <div className="flex flex-wrap items-center gap-2" data-testid="how-leaderboard-menu">
                <span className="inline-flex min-h-11 items-center rounded-md border border-ink bg-[#c8ff3d] px-4 text-[16px] font-semibold">
                  {LEADERBOARD_TITLE}
                </span>
                {OCEAN_THEMES.map((theme) => (
                  <span key={theme.slug} className="inline-flex min-h-11 items-center rounded-md border border-[#d4ef9a] bg-[#f3ffd6] px-4 text-[16px]">
                    {theme.name}
                  </span>
                ))}
                <span className="mx-1 hidden h-8 w-px bg-ink sm:inline-block" aria-hidden="true" />
                {POOL_THEMES.map((theme) => (
                  <span key={theme.slug} className="inline-flex min-h-11 items-center rounded-md border border-[#d4ef9a] bg-[#f3ffd6] px-4 text-[16px]">
                    {theme.name}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {divisions.map((division) => (
                  <span key={division.id} className="inline-flex min-h-11 items-center rounded-md border border-[#e3e6e8] bg-[#f3f5f6] px-3 text-[15px]">
                    {division.label}
                  </span>
                ))}
              </div>
            </div>
            <figcaption className={CAP}>
              The leaderboard: Global Surfer of the Year, the 13 Ocean modalities and the 4 Pool modalities; below, the
              divisions.
            </figcaption>
          </figure>

          <div className="mt-8 flex items-baseline gap-3.5">
            <h3 className="font-serif text-[32px]">Ocean</h3>
            <span className="text-[#59636a]">13 modalities · weight ×1 or ×1.25</span>
          </div>
          <div className="mt-4 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {OCEAN_THEMES.map((theme) => (
              <ModalityCard key={theme.slug} theme={theme} />
            ))}
          </div>
          <div className="mt-8 flex items-baseline gap-3.5">
            <h3 className="font-serif text-[32px]">Pool</h3>
            <span className="text-[#59636a]">4 modalities · weight ×0.75</span>
          </div>
          <div className="mt-4 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {POOL_THEMES.map((theme) => (
              <ModalityCard key={theme.slug} theme={theme} />
            ))}
          </div>
          <p className="mt-3.5 text-[14px] text-[#59636a]">
            The weight is each modality&apos;s weight in Global Surfer of the Year. “Overhead” = wave face above the
            surfer&apos;s head when standing; “waist” = wave face up to the surfer&apos;s waist when standing.
          </p>
        </div>
      </section>

      <section id="one" className="border-b border-line py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>5 · Choosing the modality</p>
          <h2 className={TITLE}>One wave enters one modality.</h2>
          <p className={SUB}>
            The surfer chooses which. Tube and Beach Break take any wave of that type, of any size. A surfer who wants to
            race Tube and Tube of Consequence in the same week sends two different waves.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[14px] border border-line bg-white p-5">
              <h3 className="font-serif text-[24px]">You choose</h3>
              <p className="mt-2 text-[15.5px] text-[#3a444a]">
                When you submit, you pick the modality and see its one-liner, so you know what the judges will look at.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span className="rounded-[10px] border border-line bg-foam px-3 py-2 text-[14.5px] font-bold">Your wave</span>
                <span className="text-[22px] text-[#59636a]">→</span>
                <span className="rounded-[10px] border border-[#c9e88a] bg-[#f3fbe2] px-3 py-2 text-[14.5px] font-bold">One modality</span>
              </div>
            </div>
            <div className="rounded-[14px] border border-line bg-white p-5">
              <h3 className="font-serif text-[24px]">Never two</h3>
              <p className="mt-2 text-[15.5px] text-[#3a444a]">
                The same wave cannot be entered in two modalities, and the same file cannot be entered twice.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span className="rounded-[10px] border border-line bg-foam px-3 py-2 text-[14.5px] font-bold">Your wave</span>
                <span className="text-[22px] text-[#59636a]">→</span>
                <span className="rounded-[10px] border border-[#f1b9b9] bg-[#fdecec] px-3 py-2 text-[14.5px] font-bold text-[#9b1c1c]">
                  Two modalities
                </span>
              </div>
            </div>
            <div className="rounded-[14px] border border-line bg-white p-5">
              <h3 className="font-serif text-[24px]">“Doesn&apos;t fit this modality”</h3>
              <p className="mt-2 text-[15.5px] text-[#3a444a]">
                If judges see a wave in the wrong modality, they flag it inside “Report this wave”. A human review takes
                it out. If the week is still open, the surfer can submit it again in the right modality.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="global" className="border-b border-line bg-foam py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>6 · The overall ranking</p>
          <h2 className={TITLE}>Global Surfer of the Year.</h2>
          <p className={SUB}>
            Above every modality sits Global Surfer of the Year. It adds the season points of <b>all</b> modalities, each
            multiplied by its weight. Each modality&apos;s season points are the sum of your best 10 weeks in that
            modality. It is the ranking that opens by default on the leaderboard.
          </p>
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_1.1fr]">
            <div className="rounded-2xl border border-line bg-white p-[22px]">
              <div className="flex gap-3 border-b border-line pb-1.5 text-[12px] uppercase tracking-[0.12em] text-[#59636a]">
                <span className="flex-1">Modality (example surfer)</span>
                <span className="w-[90px] text-right">Season pts</span>
                <span className="w-[70px] text-center">Weight</span>
                <span className="w-[100px] text-right">Counts</span>
              </div>
              {[
                ["Tube", "1,000", "×1", "1,000", "bg-[#eef1f2]"],
                ["Big Wave Paddle-In", "800", "×1.25", "1,000", "bg-[#c8ff3d]"],
                ["Pool Aerial", "600", "×0.75", "450", "bg-[#e3ecf8] text-[#1d4c9c]"],
              ].map(([name, pts, mul, res, cls]) => (
                <div key={name} className="my-2.5 flex items-center gap-3">
                  <span className="flex-1 font-bold">{name}</span>
                  <span className="w-[90px] text-right tabular-nums">{pts}</span>
                  <span className={`w-[70px] rounded-lg py-0.5 text-center font-serif text-[20px] ${cls}`}>{mul}</span>
                  <span className="w-[100px] text-right font-bold tabular-nums">{res}</span>
                </div>
              ))}
              <div className="mt-2.5 flex justify-between border-t-2 border-ink pt-2.5 font-serif text-[28px]">
                <span>Global Surfer of the Year</span>
                <span>2,450</span>
              </div>
              <p className="mt-2.5 text-[14px] text-[#59636a]">Example with made-up points, to show the calculation.</p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-[22px]">
              <h3 className="font-serif text-[26px]">Three weights</h3>
              <div className="mt-3 space-y-2 text-[14.5px]">
                <div className="flex items-center gap-2.5">
                  <span className="w-16 rounded-lg bg-[#c8ff3d] py-0.5 text-center font-serif text-[22px]">×1.25</span>
                  <span className="h-[18px] w-[min(300px,40%)] rounded-[5px] border border-[#a9e62a] bg-[#c8ff3d]" />
                  <span>The big and high-risk Ocean modalities</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-16 rounded-lg bg-[#eef1f2] py-0.5 text-center font-serif text-[22px]">×1</span>
                  <span className="h-[18px] w-[min(240px,32%)] rounded-[5px] bg-[#dfe4e6]" />
                  <span>The other Ocean modalities</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-16 rounded-lg bg-[#e3ecf8] py-0.5 text-center font-serif text-[22px] text-[#1d4c9c]">×0.75</span>
                  <span className="h-[18px] w-[min(180px,24%)] rounded-[5px] bg-[#c9d9ee]" />
                  <span>The 4 Pool modalities</span>
                </div>
              </div>
              <p className="mt-3 text-[14px] text-[#59636a]">
                In the table, the total already includes the weights. Points of each week: 1st 1,000 · 2nd 571 · 3rd 393,
                and so on down the published scale.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="divisions" className="border-b border-line py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>7 · Divisions</p>
          <h2 className={TITLE}>Six divisions, men&apos;s and women&apos;s.</h2>
          <p className={SUB}>
            The same divisions as today in every modality. Your division age is your age on the date of the wave. Open is
            for everyone.
          </p>
          <div className="mt-5">
            {divisions.map((division) => (
              <span key={division.id} className="mb-1 mr-1 inline-block rounded-full border border-line bg-white px-3 py-0.5 text-[14px] font-bold">
                {division.label}
              </span>
            ))}
          </div>
          <div className="mt-6 rounded-[14px] border border-line border-l-[5px] border-l-[#f0c39c] bg-white p-5">
            <h3 className="font-serif text-[24px]">The three 18+ modalities</h3>
            <p className="mt-2 text-[15.5px] text-[#3a444a]">
              Step-Off Tube, Big Wave Paddle-In and Big Wave Tow-In are open only to athletes 18 or older. They have no
              sub-18 and no sub-15 division.
            </p>
            <div className="mt-2.5">
              {["Open", "Masters 40+", "50+", "60+"].map((label) => (
                <span key={label} className="mb-1 mr-1 inline-block rounded-full border border-line bg-white px-3 py-0.5 text-[14px] font-bold">
                  {label}
                </span>
              ))}
              {["Sub-18", "Sub-15"].map((label) => (
                <span
                  key={label}
                  className="mb-1 mr-1 inline-block rounded-full border border-[#f1b9b9] bg-[#fdecec] px-3 py-0.5 text-[14px] font-bold text-[#9b1c1c] line-through"
                >
                  {label}
                </span>
              ))}
              <span className="text-[14px] text-[#59636a]">(men&apos;s and women&apos;s)</span>
            </div>
          </div>
        </div>
      </section>

      <section id="judges" className="border-b border-line bg-foam py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>8 · Who judges</p>
          <h2 className={TITLE}>Surfers judge surfers.</h2>
          <p className={SUB}>Five colleges, equal weight. Every college counts the same in the result.</p>
          <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Public", "Every surf fan.", "Never paid", false],
              ["Ranked", "Every athlete who submitted a wave this season.", "Never paid", false],
              ["Chamber", "The current top 20% of each modality's season table.", "Never paid", false],
              ["Professionals", "Surfers ranked by the WSL, national surfing federations, S League or an equivalent.", "3% of the purse", true],
              ["Legends", "World champions, and the league's own title champions.", "3% of the purse", true],
            ].map(([name, body, pay, paid]) => (
              <div key={String(name)} className="rounded-[14px] border border-line border-t-[6px] border-t-[#c8ff3d] bg-white p-[18px]">
                <b className="block font-serif text-[24px]">{name}</b>
                <p className="mt-1.5 min-h-[84px] text-[14.5px] text-[#59636a]">{body}</p>
                <span className={`inline-block rounded-md px-2 py-0.5 text-[12px] font-bold uppercase tracking-[0.06em] ${paid ? "bg-[#c8ff3d]" : "bg-[#eef1f2]"}`}>
                  {pay}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3.5 flex items-center gap-2.5 font-bold text-ocean">
            <span className="h-[3px] flex-1 rounded-sm bg-[#c8ff3d]" />
            <span>All five colleges · equal weight</span>
            <span className="h-[3px] flex-1 rounded-sm bg-[#c8ff3d]" />
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <div className="rounded-[14px] border border-line bg-white p-5">
              <h3 className="font-serif text-[24px]">One judge, one college</h3>
              <p className="mt-2.5 text-[#3a444a]">Nobody judges in two colleges at the same time. Each judge sits in one college only.</p>
            </div>
            <div className="rounded-[14px] border border-[#c9e88a] bg-[#f3fbe2] p-5">
              <h3 className="font-serif text-[24px]">Public = every surf fan who does not compete</h3>
              <p className="mt-2.5 text-[#3a444a]">
                Because nobody sits in two colleges, the Public college is only for people who do not compete. Athletes
                who compete judge in Ranked, Chamber, Professionals or Legends.
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "No judge sees the surfer's name.",
              "No one judges their own ranking.",
              "No ballot is ever a score: each judge places each wave in their own list.",
              "Every judgment is sealed, stamped and open to inspection.",
            ].map((line) => (
              <div key={line} className="rounded-xl border border-line bg-white px-3.5 py-3 text-[15px]">
                <b>{line}</b>
              </div>
            ))}
          </div>
          <div className="mt-8 grid items-center gap-7 md:grid-cols-2">
            <div>
              <h3 className="font-serif text-[32px]">How judging works</h3>
              <p className={SUB}>Watch the judging, step by step.</p>
            </div>
            <YouTubeEmbed
              testId="how-it-works-judging"
              id={HOME_VIDEOS.howJudging}
              title="How Judging Works"
              captionClass="text-[#59636a]"
            />
          </div>
        </div>
      </section>

      <section id="subrankings" className="border-b border-line py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>9 · Sub-rankings</p>
          <h2 className={TITLE}>Spots &amp; Crews.</h2>
          <p className={SUB}>
            You don&apos;t have to beat the world. Sub-rankings show where you stand at your place or among your group.
            Nothing is judged again: a sub-ranking reorders waves that are already ranked. When you create one, you choose
            its type: <b>Spot</b> or <b>Crew</b>.
          </p>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-line border-t-[5px] border-t-[#1D5FD6] bg-white p-[22px]">
              <span className="inline-block rounded-[5px] bg-[#E9F0FD] px-2 py-0.5 text-[12px] font-extrabold tracking-[0.12em] text-[#1D5FD6]">
                SPOT
              </span>
              <h3 className="mt-2.5 font-serif text-[36px]">Waves surfed at one place</h3>
              <ul className="mt-2.5 list-disc space-y-1 pl-5 text-[#3a444a]">
                <li>One place: a break or a pool. Example: #pipeline (Pipeline and Backdoor).</li>
                <li>Counts only the waves surfed there, of every modality, in one list, each with its weight.</li>
                <li>When you submit, you say where the wave was surfed. It enters that Spot automatically.</li>
                <li>The league created the six famous Spots: #pipeline, #mavericks, #jbay, #teahupoo, #nazare, #arpoador.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-line border-t-[5px] border-t-[#D9590B] bg-white p-[22px]">
              <span className="inline-block rounded-[5px] bg-[#FDF0E6] px-2 py-0.5 text-[12px] font-extrabold tracking-[0.12em] text-[#D9590B]">
                CREW
              </span>
              <h3 className="mt-2.5 font-serif text-[36px]">A group of surfers</h3>
              <ul className="mt-2.5 list-disc space-y-1 pl-5 text-[#3a444a]">
                <li>A group of people: friends, a company, a class. Example: #carioca.</li>
                <li>Orders its members by each member&apos;s Global Surfer of the Year.</li>
                <li>You join a Crew yourself, whenever you find it.</li>
              </ul>
            </div>
          </div>
          <div className="mt-7 grid gap-7 md:grid-cols-2">
            <figure>
              <Shot src="/how-it-works/GSR_Subrankings_Publico.png" alt="Sub-rankings section, public view, design reference" width={1440} height={1531} />
              <figcaption className={CAP}>
                SUB-RANKINGS section, public view: Featured list of Spots, Crews and countries, and the #pipeline Spot
                panel. Design reference from the approved package; its data is fictional.
              </figcaption>
            </figure>
            <figure>
              <Shot src="/how-it-works/GSR_Subrankings_Logado.png" alt="Sub-rankings section, signed-in view, design reference" width={1440} height={1531} />
              <figcaption className={CAP}>
                SUB-RANKINGS section, signed in: the Yours tab with your Spots and Crews, your place in each, and “+ New
                Spot” / “+ New Crew”. Design reference; its data is fictional.
              </figcaption>
            </figure>
          </div>
          <div className="mt-7 grid gap-7 md:grid-cols-2">
            <figure>
              <div className={`${SHOT} p-5`}>
                <p className="text-[12px] font-extrabold tracking-[0.12em] text-[#1D5FD6]">SPOT</p>
                <h3 className="mt-2 font-serif text-[36px]">#PIPELINE</h3>
                <p className="mt-2 text-[15px] text-[#3a444a]">
                  Counts only waves surfed at Pipeline and Backdoor, all modalities, each with its weight.
                </p>
                <p className="mt-3">
                  <Link href="/rankings/sub-pipeline" className="font-semibold text-ocean">
                    Open the #pipeline Spot →
                  </Link>
                </p>
              </div>
              <figcaption className={CAP}>
                A Spot page: “Counts only waves surfed at Pipeline and Backdoor, all modalities, each with its weight.”
              </figcaption>
            </figure>
            <figure>
              <div className={`${SHOT} p-5`}>
                <p className="text-[12px] font-extrabold tracking-[0.12em] text-[#D9590B]">CREW</p>
                <h3 className="mt-2 font-serif text-[36px]">#CARIOCA</h3>
                <p className="mt-2 text-[15px] text-[#3a444a]">Ranked by Global Surfer of the Year.</p>
                <p className="mt-3">
                  <Link href="/rankings/sub-carioca" className="font-semibold text-ocean">
                    Open the #carioca Crew →
                  </Link>
                </p>
              </div>
              <figcaption className={CAP}>
                A Crew page: “Ranked by Global Surfer of the Year.” A signed-in surfer who is not a member sees the Join
                button here.
              </figcaption>
            </figure>
          </div>
          <h3 className="mt-12 font-serif text-[32px]">Found out about a sub-ranking later? You can still join.</h3>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-[14px] border border-line bg-white p-[18px]">
              <h3 className="font-serif text-[22px]">Join a Crew</h3>
              <p className="mt-1.5 text-[15px] text-[#3a444a]">
                Open the Crew&apos;s page and press{" "}
                <span className="inline-block rounded-[10px] bg-[#D9590B] px-3 py-0.5 text-[14px] font-bold text-white">Join</span>, or
                join from the SUB-RANKINGS panel on the leaderboard.
              </p>
            </div>
            <div className="rounded-[14px] border border-line bg-white p-[18px]">
              <h3 className="font-serif text-[22px]">Link a Spot to a wave</h3>
              <p className="mt-1.5 text-[15px] text-[#3a444a]">
                In My Waves, add or change the Spot of a wave you already submitted, so it counts in the Spot where it was
                surfed.
              </p>
            </div>
            <div className="rounded-[14px] border border-line bg-white p-[18px]">
              <h3 className="font-serif text-[22px]">Reserved names</h3>
              <p className="mt-1.5 text-[15px] text-[#3a444a]">
                No sub-ranking can be created under a country name. Countries stay a filter of Global Surfer of the Year.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="watch" className="bg-foam py-[72px]">
        <div className={WRAP}>
          <p className={KICKER}>10 · Watch</p>
          <h2 className={TITLE}>Watch how it works · 60 s</h2>
          <div className="mt-8 grid items-start gap-7 md:grid-cols-2">
            <YouTubeEmbed
              testId="how-it-works-60"
              id={HOME_VIDEOS.howItWorks}
              title="Watch how it works · 60 s"
              captionClass="text-[#59636a]"
            />
            <div>
              <h3 className="font-serif text-[30px]">Free to enter</h3>
              <p className="mt-2 text-[19px] text-[#3a444a]">
                Entry is free. No membership. Every 3 judgments you seal earn 1 entry, banked across the season.
              </p>
              <h3 className="mt-5 font-serif text-[30px]">Season One</h3>
              <p className="mt-2 text-[19px] text-[#3a444a]">
                1 January – 31 October 2027 · {weeks} weeks.{" "}
                <Link href="/calendar" className="text-ocean">
                  Full calendar →
                </Link>
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/rules" className={BTN}>
                  Rules
                </Link>
                <Link href="/faq" className={BTN}>
                  FAQ
                </Link>
                <Link href="/sponsors" className={BTN}>
                  Sponsors
                </Link>
                <Link href={submitHref} className={LIME}>
                  Submit your wave
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
