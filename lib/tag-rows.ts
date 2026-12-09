import type { ColumnRow } from "@/lib/ranking-columns";
import { athleteAccess } from "@/lib/minor-privacy";

type Subject = Parameters<typeof athleteAccess>[0];

type TagBoard = {
  rows: {
    athleteId: string;
    derivedPlace: number;
    points: number;
    athlete: {
      displayName: string;
      slug: string;
      birthDate: Subject["birthDate"];
      user: { accountStatus: Subject["accountStatus"]; signedUpMinor: boolean; publicOptIn: boolean };
    };
  }[];
} | null;

/** A hashtag board as column rows, in sub-ranking order, marking the signed-in athlete. */
export function tagRows(board: TagBoard, viewer: string | null): ColumnRow[] {
  return (board?.rows ?? []).map((row) => ({
    place: row.derivedPlace,
    athleteId: row.athleteId,
    name: row.athlete.displayName,
    slug: row.athlete.slug,
    publicProfile: athleteAccess({
      birthDate: row.athlete.birthDate,
      accountStatus: row.athlete.user.accountStatus,
      signedUpMinor: row.athlete.user.signedUpMinor,
      publicOptIn: row.athlete.user.publicOptIn,
    }).publicProfile,
    points: row.points,
    me: viewer !== null && row.athleteId === viewer,
  }));
}
