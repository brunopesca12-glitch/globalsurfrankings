import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/Guide";
import { SponsorContact } from "@/components/SponsorContact";
import { THEMES } from "@/lib/catalogue";
import { EDITIONS } from "@/lib/constitution";
import { longDate, mondayCount, PRESEASON, SEASON_ONE } from "@/lib/seasons";

export const metadata: Metadata = {
  title: "Sponsors",
  description: "What Global Surf Rankings is, who it is for, the Season One calendar, and how to write to us. Prize money is to be announced.",
};

export default function SponsorsPage() {
  const seasonMondays = mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn);
  const preseasonMondays = mondayCount(PRESEASON.startsOn, PRESEASON.endsOn);

  return (
    <GuidePage
      eyebrow="Global Surf Rankings"
      title="Sponsors"
      lede="GSR is an asynchronous surf circuit. Surfers enter waves. Judges place them. The site publishes the result. Season One has no sponsor, and prize money is to be announced."
    >
      <GuideSection title="What GSR is">
        <p>
          A surfer films a wave and enters the original file. Judges place that wave against others in the same modality.
          Every Monday the site publishes the places. Season points and ranking status are the result a surfer can see
          today. Ocean entry is free. Pool entry is free.
        </p>
        <p>
          There are {THEMES.length} modalities. Each one is its own tournament, with its own board and its own points. Each
          modality has {EDITIONS.length} divisions: {EDITIONS.map((edition) => edition.label).join(", ")}. The wave can have been
          ridden anywhere. The question is who rode the best wave, not who won a heat.
        </p>
      </GuideSection>

      <GuideSection title="Who it is for">
        <p>
          Surfers enter. Judges place the waves. Anyone can read the public rankings, watch a wave after it has been
          ranked, and read Monday&apos;s verdict. The site is in English.
        </p>
        <p>
          We do not publish visitor counts, follower counts, or a demographic breakdown. There is no media kit and no
          list of partners.
        </p>
      </GuideSection>

      <GuideSection title="Season One calendar">
        <p>
          Preseason is {longDate(PRESEASON.startsOn)} through {longDate(PRESEASON.endsOn)} ({preseasonMondays} Mondays).
          Preseason points do not count toward Season One. Results still publish on Monday.
        </p>
        <p>
          Season One is {longDate(SEASON_ONE.startsOn)} through {longDate(SEASON_ONE.endsOn)} ({seasonMondays} Mondays).
          Every modality stays open for the whole season. The verdict is published every Monday at 12:00 São Paulo
          time. Champions are crowned {SEASON_ONE.galaLabel}.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {THEMES.map((theme) => (
            <li key={theme.slug} className="border border-line bg-white px-3 py-3">
              <Link href={`/board/${theme.slug}`} className="font-medium text-ink hover:text-ocean">
                {theme.name}
              </Link>
              {theme.note ? <p className="mt-1 text-sm text-ink/70">{theme.note}</p> : null}
            </li>
          ))}
        </ul>
        <p>
          The full list is on the <Link href="/calendar" className="text-ocean hover:underline">calendar</Link>.
        </p>
      </GuideSection>

      <GuideSection title="What a sponsor gets">
        <p>
          Season One has no sponsor. Prize money is to be announced. The prize-money columns stay on the athlete and
          stay blank. A blank is not an amount anyone is owed, and it is not a promise.
        </p>
        <p>
          This site does not sell a sponsorship, and it does not list a price, a logo placement, exclusivity, or a
          package. Nothing here is an offer. A conversation starts by writing to us.
        </p>
      </GuideSection>

      <GuideSection title="Contact">
        <SponsorContact />
      </GuideSection>
    </GuidePage>
  );
}
