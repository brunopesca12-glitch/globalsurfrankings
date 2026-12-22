/**
 * Constitution S1 candidate of 04/12, literal extracts (markdown markers removed: the "### " heading prefix and bold).
 * Source copy committed at content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md.
 * Art. 32 is the rewrite authorised by Bruno on 15/12 15:00 ("Reescreve o artigo de acordo com o que eu te passei agora.").
 * Art. 5 is the correction of 15/12 15:19 (Bruno, chat t872u; DIARIO_DE_DECISOES.md line 290).
 * Do not edit these strings by hand: tests/gd86-d.test.ts checks them against the committed copy.
 */

export const CONSTITUTION_COPY_PATH = "content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md";

/** Official file line 45. */
export const ART5_TITLE = "Art. 5 The divisions.";

/** Official file line 47, Art. 5 (correction of 15/12 15:19). */
export const ART5_EN = "For Season 1 there are, per modality, these divisions, each for men and for women: Open, Masters 40+, 50+, 60+, sub-18 and sub-15. Open is for everyone. Masters 40+, 50+ and 60+ are by minimum age, with no upper limit: 40+ is open to any athlete aged 40 or older, 50+ to any athlete aged 50 or older, and 60+ to any athlete aged 60 or older. An athlete may enter any of these divisions whose minimum age they have reached, and chooses. On submission, the platform offers first the easiest of them: the division with the highest minimum age the athlete has reached. Sub-18 is for athletes under 18, and sub-15 for athletes under 15. No account is opened for anyone under 13 (Art. 7), so sub-15 is for athletes aged 13 and 14, and sub-18 for athletes aged 13 to 17. Open remains open to them. Sub-12 is promised for year two and is not a Season 1 division. The athlete's age on the date of the wave governs.";

/** Official file Art. 32 title. */
export const ART32_TITLE = "Art. 32 The envelope is sacred. ◆";

/** Official file Art. 32 body. */
export const ART32_EN = `A wave's envelope carries, at most: the cover, before the wave: the week's name of the modality — Tube of the Week, Consequence Tube of the Week, Step-Off Tube of the Week, Frontside Line of the Week, Big Frontside Line of the Week, Backside Line of the Week, Big Backside Line of the Week, Beach Break Wave of the Week, Overhead Wave of the Week, Small-Wave Ride of the Week, Aerial of the Week, Big Paddle-In Wave of the Week, Big Tow-In Wave of the Week, Pool Tube of the Week, Pool Frontside Line of the Week, Pool Backside Line of the Week, Pool Aerial of the Week — beginning with the modality sponsor, once that seat is sold. When the name is long it is set on two lines: the first, "[modality sponsor] Pool Frontside Line"; the second, "of the Week", in a slightly smaller size. Below, the week and the season. The cover carries only the GSR watermark, in the top-right corner: no written "Global Surf Rankings", and no founding presenter. The wave: only the GSR watermark, in the top-right corner, and the athlete's caption below. No sponsor brand anywhere on the footage. The back cover: Global Surf Rankings, with "presented by [founding presenter]" as a discreet subtitle, never larger than Global Surf Rankings; "The best wave wins."; and gsr.surf. And, only when the wave is shown within a sponsored sub-ranking (its page, its Monday cards and links shared from it), the sub-ranking card (≤1.5s, after the back cover: "[Sub-ranking] by [brand]"). On the main rankings the wave carries only the league's layers. Nothing else, ever — no advertisement, no third party touches a surfer's footage.`;

/** Official file line 268, Art. 33. */
export const ART33_EN = "Any brand may present any sub-ranking — from a spot's ranking to the ranking of its own employees. What is bought is the sub-ranking's surface (page, widget, Monday cards) and the sub-ranking card on waves shown within it (Art. 32). Dynamic price floor, proportional to the sub-ranking's measured activity; outbids are public, with the incumbent's right to match [d]. The sponsor's deposit is published (Art. 25), with consent collected in the Sponsor Terms.";

/** Official file line 260, Title 6 intro (seats sold under a published standard contract). */
export const TITLE6_INTRO_EN = "Money has two doors: seats (the league presentation and the modality titles, sold by the platform under a published standard contract) and sub-rankings, sponsored self-service (Art. 33). Money entering through either door is split by the One Law (Art. 24).";

/** The Art. 33 price floor sentence, a literal slice of ART33_EN. No numeric price exists in it. */
export const ART33_PRICE_FLOOR_EN = ART33_EN.slice(
  ART33_EN.indexOf("Dynamic price floor"),
  ART33_EN.indexOf("[d].") + "[d].".length,
);
