/**
 * Constitution S1 candidate of 04/12, literal extracts (markdown markers removed: the "### " heading prefix and bold).
 * Source copy committed at content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md.
 * Art. 32 is the rewrite authorised by Bruno on 15/12 15:00 ("Reescreve o artigo de acordo com o que eu te passei agora.").
 * Do not edit these strings by hand: tests/gd86-d-constitution.test.ts checks them against the committed copy.
 */

export const CONSTITUTION_COPY_PATH = "content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md";

/** Official file line 251. */
export const ART32_TITLE = "Art. 32 The envelope is sacred. ◆";

/** Official file line 253. */
export const ART32_EN = "A wave's envelope carries, at most: the cover, before the wave: the week's name of the modality — Tube of the Week, Aerial of the Week, Big Wave of the Week, Small-Wave Ride of the Week, Frontside Line of the Week, Backside Line of the Week, Wave Pool Ride of the Week — beginning with the modality sponsor, once that seat is sold. When the name is long it is set on two lines: the first, \"[modality sponsor] Wave Pool Ride\"; the second, \"of the Week\", in a slightly smaller size. Below, the week and the season. The cover carries only the GSR watermark, in the top-right corner: no written \"Global Surf Rankings\", and no founding presenter. The wave: only the GSR watermark, in the top-right corner, and the athlete's caption below. No sponsor brand anywhere on the footage. The back cover: Global Surf Rankings, with \"presented by [founding presenter]\" as a discreet subtitle, never larger than Global Surf Rankings; \"The best surfer wins.\"; and www.GlobalSurfRankings.com. And, only when the wave is shown within a sponsored sub-ranking (its page, its Monday cards and links shared from it), the sub-ranking card (≤1.5s, after the back cover: \"[Sub-ranking] by [brand]\"). On the main rankings the wave carries only the league's layers. Nothing else, ever — no advertisement, no third party touches a surfer's footage.";

/** Official file line 257, Art. 33. */
export const ART33_EN = "Any brand may present any sub-ranking — from a spot's ranking to the ranking of its own employees. What is bought is the sub-ranking's surface (page, widget, Monday cards) and the sub-ranking card on waves shown within it (Art. 32). Dynamic price floor, proportional to the sub-ranking's measured activity; outbids are public, with the incumbent's right to match [d]. The sponsor's deposit is published (Art. 25), with consent collected in the Sponsor Terms.";

/** Official file line 249, Title 6 intro (seats sold under a published standard contract). */
export const TITLE6_INTRO_EN = "Money has two doors: seats (the league presentation and the modality titles, sold by the platform under a published standard contract) and sub-rankings, sponsored self-service (Art. 33). Money entering through either door is split by the One Law (Art. 24).";

/** The Art. 33 price floor sentence, a literal slice of ART33_EN. No numeric price exists in it. */
export const ART33_PRICE_FLOOR_EN = ART33_EN.slice(
  ART33_EN.indexOf("Dynamic price floor"),
  ART33_EN.indexOf("[d].") + "[d].".length,
);
