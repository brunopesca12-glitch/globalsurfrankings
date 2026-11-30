import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readWeeklyQueue, type JudgeSession } from "@/lib/judge-queue";

export type HeaderViewer =
  | { signedIn: false }
  | { signedIn: true; role: "ADMIN" | "ATHLETE"; judge: JudgeSession | null; banned: boolean };

async function readSession() {
  try {
    return await auth();
  } catch {
    return null;
  }
}

/** What the header shows. Reads the judge queue and does not open ballots. */
export async function loadHeaderViewer(): Promise<HeaderViewer> {
  const session = await readSession();
  const userId = session?.user?.id;
  if (!userId) return { signedIn: false };

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, suspendedAt: true, bannedAt: true },
    });
    if (!user) return { signedIn: false };
    if (user.suspendedAt || user.bannedAt) {
      return { signedIn: true, role: user.role, judge: null, banned: user.bannedAt != null };
    }
    try {
      return { signedIn: true, role: user.role, judge: await readWeeklyQueue(userId), banned: false };
    } catch {
      return { signedIn: true, role: user.role, judge: null, banned: false };
    }
  } catch {
    return {
      signedIn: true,
      role: session?.user?.role === "ADMIN" ? "ADMIN" : "ATHLETE",
      judge: null,
      banned: false,
    };
  }
}
