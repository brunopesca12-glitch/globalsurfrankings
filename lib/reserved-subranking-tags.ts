import { COUNTRY_CODES, countryOptions } from "@/lib/countries";
import { normalizeHashtag } from "@/lib/leaderboard";
import { FAMOUS_SPOT_TAGS } from "@/lib/subranking-kinds";

const DIVISIONS = [
  "men",
  "mens",
  "women",
  "womens",
  "open",
  "junior",
  "juniors",
  "u15",
  "u18",
  "sub15",
  "sub18",
  "masters",
  "masters40",
  "masters50",
  "masters60",
  "master",
];

const MODALITIES = [
  "pool",
  "poolride",
  "wavepool",
  "tube",
  "besttube",
  "barrel",
  "aerial",
  "bestaerial",
  "frontside",
  "backside",
  "paddlein",
  "biggestpaddlein",
  "bigwave",
  "smallwave",
  "bestsmallwave",
  "tubeofconsequence",
  "stepofftube",
  "frontsidelines",
  "backsidelines",
  "beachbreak",
  "bigwavepaddlein",
  "bigwavetowin",
  "pooltube",
  "poolaerial",
  "global",
  "thecrown",
  "crown",
];

const BRANDS = [
  "ripcurl",
  "quiksilver",
  "billabong",
  "roxy",
  "hurley",
  "oakley",
  "vans",
  "volcom",
  "oneill",
  "oneil",
  "patagonia",
  "wsl",
  "redbull",
  "monster",
  "nike",
  "adidas",
  "rvca",
  "reef",
  "dcshoes",
  "bodyglove",
  "xcel",
  "fcs",
  "futures",
  "channelisland",
  "cisurfboards",
  "firewire",
  "lostsurfboards",
  "jsindustries",
  "pyzelsurfboards",
];

const EXTRA_PLACES = ["hawaii", "hawaiian"];

function fold(value: string): string {
  return normalizeHashtag(value);
}

function reservedSet(): Set<string> {
  const tags = new Set<string>();
  for (const code of COUNTRY_CODES) tags.add(fold(code));
  for (const option of countryOptions("en")) {
    tags.add(fold(option.name));
    tags.add(fold(option.code));
  }
  for (const item of [...DIVISIONS, ...MODALITIES, ...BRANDS, ...EXTRA_PLACES]) tags.add(fold(item));
  tags.add("brazil");
  tags.add("usa");
  tags.add("unitedstates");
  tags.add("australia");
  tags.add("portugal");
  tags.add("france");
  tags.add("indonesia");
  tags.add("japan");
  tags.add("uk");
  tags.add("unitedkingdom");
  for (const tag of FAMOUS_SPOT_TAGS) tags.add(fold(tag));
  return tags;
}

const RESERVED = reservedSet();

export const RESERVED_SUBRANKING_MESSAGE =
  "That name is reserved. Country names, the six league Spots, divisions, modalities, and major surf or commercial brands cannot be used as sub-ranking tags.";

export function isReservedSubrankingTag(raw: string): boolean {
  const key = fold(raw.replace(/#/g, ""));
  if (!key) return false;
  return RESERVED.has(key);
}

/** Famous league Spots stay public even though nobody else may create them. */
export function isPublicSubrankingTag(raw: string): boolean {
  const key = fold(raw.replace(/#/g, ""));
  if (!key) return false;
  if ((FAMOUS_SPOT_TAGS as readonly string[]).includes(key)) return true;
  return !RESERVED.has(key);
}

export function withoutReservedSubrankingTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => isPublicSubrankingTag(tag));
}

export function withoutReservedSubrankingCounts<T extends { tag: string }>(items: readonly T[]): T[] {
  return items.filter((item) => isPublicSubrankingTag(item.tag));
}
