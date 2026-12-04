import { prisma } from "@/lib/db";
import { guardianSecret, issueGuardianToken } from "@/lib/guardian";

/**
 * Issues the three single-use guardian links and stores only their hashes.
 * Shared by the guardian email (app/actions/guardian.ts) and the staging-only
 * QA page. Not a server action: nothing here is callable from the browser.
 * The returned URLs carry live tokens: never log, store or print them.
 */
export async function issueGuardianLinks(userId: string, origin: string) {
  const secret = guardianSecret();
  const accept = issueGuardianToken({ userId, purpose: "ACCEPT", secret });
  const deletion = issueGuardianToken({ userId, purpose: "DELETE", secret });
  const manage = issueGuardianToken({ userId, purpose: "MANAGE", secret });
  await prisma.guardianToken.deleteMany({ where: { userId, purpose: { in: ["ACCEPT", "DELETE"] }, usedAt: null } });
  await prisma.guardianToken.createMany({
    data: [
      { userId, purpose: "ACCEPT", tokenHash: accept.tokenHash, expiresAt: accept.expiresAt },
      { userId, purpose: "DELETE", tokenHash: deletion.tokenHash, expiresAt: deletion.expiresAt },
      { userId, purpose: "MANAGE", tokenHash: manage.tokenHash, expiresAt: manage.expiresAt },
    ],
  });
  return {
    acceptUrl: `${origin}/guardian/accept?token=${encodeURIComponent(accept.token)}`,
    deleteUrl: `${origin}/guardian/delete?token=${encodeURIComponent(deletion.token)}`,
    manageUrl: `${origin}/guardian/manage?token=${encodeURIComponent(manage.token)}`,
  };
}
