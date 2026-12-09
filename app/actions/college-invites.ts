"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { COLLEGE_SEAT_LABEL, isManualCollege } from "@/lib/tribunal";

/**
 * Admin-only invite controls for /admin/colleges. A non-admin gets "forbidden" and nothing is read or written.
 * The raw token leaves the server only in the return value of generate/reveal, to the admin who clicked.
 * Nothing here logs it, redirects with it, or puts it in a URL. Deactivating sets expiresAt; it never deletes.
 */
export type InviteActionResult =
  | { ok: true; path?: string }
  | { ok: false; error: "forbidden" | "invalid" | "not_found" | "not_open" };

async function isAdmin(): Promise<boolean> {
  const session = await auth();
  return session?.user?.role === "ADMIN";
}

export async function generateCollegeInvite(college: string, emailInput?: string): Promise<InviteActionResult> {
  if (!(await isAdmin())) return { ok: false, error: "forbidden" };
  if (!isManualCollege(college)) return { ok: false, error: "invalid" };
  const email = (emailInput ?? "").trim().toLowerCase();
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "invalid" };
  const token = randomBytes(18).toString("hex");
  await prisma.judgeInvite.create({
    data: {
      token,
      college,
      email: email.length > 0 ? email : null,
      note: `Seats the ${COLLEGE_SEAT_LABEL[college]}.`,
      // No expiresAt: the link has no deadline until an admin deactivates it.
    },
  });
  revalidatePath("/admin/colleges");
  return { ok: true, path: `/invite/${token}` };
}

/** Copy link for an invite that is still open. Accepted or deactivated invites give no link. */
export async function revealCollegeInviteLink(inviteId: string): Promise<InviteActionResult> {
  if (!(await isAdmin())) return { ok: false, error: "forbidden" };
  const invite = await prisma.judgeInvite.findUnique({
    where: { id: String(inviteId) },
    select: { token: true, acceptedAt: true, expiresAt: true },
  });
  if (!invite) return { ok: false, error: "not_found" };
  if (invite.acceptedAt || (invite.expiresAt && invite.expiresAt.getTime() <= Date.now())) {
    return { ok: false, error: "not_open" };
  }
  return { ok: true, path: `/invite/${invite.token}` };
}

export async function deactivateCollegeInvite(inviteId: string): Promise<InviteActionResult> {
  if (!(await isAdmin())) return { ok: false, error: "forbidden" };
  const id = String(inviteId);
  const now = new Date();
  // updateMany so an accepted or already-ended invite is left exactly as it was.
  const result = await prisma.judgeInvite.updateMany({
    where: { id, acceptedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    data: { expiresAt: now },
  });
  if (result.count === 0) {
    const exists = await prisma.judgeInvite.findUnique({ where: { id }, select: { id: true } });
    return { ok: false, error: exists ? "not_open" : "not_found" };
  }
  revalidatePath("/admin/colleges");
  return { ok: true };
}
