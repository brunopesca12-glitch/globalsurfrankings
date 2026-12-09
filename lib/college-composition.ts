import { prisma } from "@/lib/db";
import { getDeskOverview } from "@/lib/desk";
import { COLLEGE_SEAT_LABEL, isManualCollege } from "@/lib/tribunal";
import type { College } from "@/lib/median";

/** A judge counts as actively judging when they sealed a ballot in this many days. */
export const ACTIVE_JUDGING_DAYS = 30;
/** The three colleges that sit on their own list at most this many names; the total is shown too. */
export const MEMBER_LIST_CAP = 200;

export const INVITE_COLLEGES = ["LEGENDS", "PROFESSIONALS"] as const;
export const OPEN_COLLEGES = ["CHAMBER", "RANKED", "PUBLIC"] as const;

export type InviteState = "PENDING" | "ACCEPTED" | "DEACTIVATED";

/** Never carries the token. The link is only fetched when an admin clicks. */
export type InviteRow = {
  inviteId: string | null;
  invited: string;
  state: InviteState | "SEATED_BY_DESK";
  createdAt: Date | null;
  acceptedAt: Date | null;
  deactivatedAt: Date | null;
  member: { userId: string; name: string; email: string } | null;
  sealedBallots: number;
  lastSealedAt: Date | null;
  judging: boolean;
};

export type MemberRow = {
  userId: string;
  name: string;
  email: string;
  sealedBallots: number;
  lastSealedAt: Date | null;
  judging: boolean;
};

export type CollegeComposition =
  | { college: College; label: string; kind: "invite"; rows: InviteRow[]; counts: { invited: number; accepted: number; pending: number; judging: number } }
  | { college: College; label: string; kind: "members"; rows: MemberRow[]; total: number; judging: number };

export function inviteState(invite: { acceptedAt: Date | null; expiresAt: Date | null }, now: Date): InviteState {
  if (invite.acceptedAt) return "ACCEPTED";
  if (invite.expiresAt && invite.expiresAt.getTime() <= now.getTime()) return "DEACTIVATED";
  return "PENDING";
}

export function isActivelyJudging(lastSealedAt: Date | null, now: Date): boolean {
  if (!lastSealedAt) return false;
  return now.getTime() - lastSealedAt.getTime() <= ACTIVE_JUDGING_DAYS * 86_400_000;
}

export async function getCollegeComposition(now: Date = new Date()): Promise<CollegeComposition[]> {
  const [desk, invites, seats] = await Promise.all([
    getDeskOverview(),
    prisma.judgeInvite.findMany({
      where: { college: { in: [...INVITE_COLLEGES] } },
      // token is deliberately not selected: it never reaches the page.
      select: { id: true, college: true, email: true, createdAt: true, expiresAt: true, acceptedAt: true, acceptedById: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.collegeSeat.findMany({
      where: { college: { in: [...INVITE_COLLEGES] } },
      select: { userId: true, college: true, createdAt: true },
    }),
  ]);

  const people = new Map(desk.people.map((person) => [person.userId, person]));
  const wanted = new Set<string>();
  for (const seat of seats) wanted.add(seat.userId);
  for (const invite of invites) if (invite.acceptedById) wanted.add(invite.acceptedById);
  for (const person of desk.people) if (person.college && !isManualCollege(person.college)) wanted.add(person.userId);

  const sealed = await prisma.ballot.groupBy({
    by: ["userId"],
    where: { status: "SEALED", userId: { in: [...wanted] } },
    _count: { _all: true },
    _max: { sealedAt: true },
  });
  const stats = new Map(sealed.map((row) => [row.userId, { count: row._count._all, last: row._max.sealedAt }]));
  const statsFor = (userId: string | null) => {
    const row = userId ? stats.get(userId) : undefined;
    return { sealedBallots: row?.count ?? 0, lastSealedAt: row?.last ?? null, judging: isActivelyJudging(row?.last ?? null, now) };
  };

  const out: CollegeComposition[] = [];
  for (const college of INVITE_COLLEGES) {
    const rows: InviteRow[] = [];
    const seen = new Set<string>();
    for (const invite of invites.filter((row) => row.college === college)) {
      const state = inviteState(invite, now);
      const person = invite.acceptedById ? people.get(invite.acceptedById) : undefined;
      if (invite.acceptedById) seen.add(invite.acceptedById);
      rows.push({
        inviteId: invite.id,
        invited: invite.email ?? "Open link (anyone with it)",
        state,
        createdAt: invite.createdAt,
        acceptedAt: invite.acceptedAt,
        deactivatedAt: state === "DEACTIVATED" ? invite.expiresAt : null,
        member: person ? { userId: person.userId, name: person.name, email: person.email } : null,
        ...statsFor(invite.acceptedById),
      });
    }
    for (const seat of seats.filter((row) => row.college === college && !seen.has(row.userId))) {
      const person = people.get(seat.userId);
      rows.push({
        inviteId: null,
        invited: person?.email ?? "(unknown account)",
        state: "SEATED_BY_DESK",
        createdAt: null,
        acceptedAt: seat.createdAt,
        deactivatedAt: null,
        member: person ? { userId: person.userId, name: person.name, email: person.email } : null,
        ...statsFor(seat.userId),
      });
    }
    out.push({
      college,
      label: COLLEGE_SEAT_LABEL[college],
      kind: "invite",
      rows,
      counts: {
        invited: rows.filter((row) => row.inviteId).length,
        accepted: rows.filter((row) => row.state === "ACCEPTED" || row.state === "SEATED_BY_DESK").length,
        pending: rows.filter((row) => row.state === "PENDING").length,
        judging: rows.filter((row) => row.judging).length,
      },
    });
  }
  for (const college of OPEN_COLLEGES) {
    const all = desk.people.filter((person) => person.college === college);
    const rows = all.slice(0, MEMBER_LIST_CAP).map((person) => ({
      userId: person.userId,
      name: person.name,
      email: person.email,
      ...statsFor(person.userId),
    }));
    out.push({ college, label: COLLEGE_SEAT_LABEL[college], kind: "members", rows, total: all.length, judging: rows.filter((row) => row.judging).length });
  }
  return out;
}
