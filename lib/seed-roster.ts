import { meetsMinimumAge } from "@/lib/age";
import type { MinimumAge } from "@/lib/min-age";

export type SeedPerson = {
  email: string;
  slug: string;
  birthDate: string;
  duty: boolean;
};

export function seedRoster<T extends SeedPerson>(
  people: readonly T[],
  todayIso: string,
  minAge: MinimumAge,
): { kept: T[]; skipped: T[] } {
  const kept: T[] = [];
  const skipped: T[] = [];
  for (const person of people) {
    if (meetsMinimumAge(person.birthDate, todayIso, minAge)) kept.push(person);
    else skipped.push(person);
  }
  return { kept, skipped };
}

export function skipSeedLine(person: SeedPerson): string {
  const duty = person.duty ? "judge duty" : "no judge duty";
  return `Skipped ${person.email} (${person.slug}): under the minimum age. No account, no wave, ${duty}, no guardian row.`;
}
