import { prisma } from "@/lib/db";
import { encryptBirthDate, isEncryptedBirthDate, isoFromBirthDate } from "@/lib/dob-crypto";

const PLACEHOLDER = "1970-01-01";

/** Encrypt any date of birth that is still stored in the clear. Does not print the date. */
export async function encryptStoredBirthDates(): Promise<number> {
  let sealed = 0;
  const users = await prisma.user.findMany({
    where: { birthDateEnc: null, birthDate: { not: null } },
    select: { id: true, birthDate: true, birthDateEnc: true },
  });
  for (const user of users) {
    const iso = isoFromBirthDate(user.birthDate);
    if (!iso || user.birthDateEnc) continue;
    await prisma.user.update({ where: { id: user.id }, data: { birthDate: user.birthDate } });
    sealed += 1;
  }
  const athletes = await prisma.athlete.findMany({
    where: { birthDateEnc: null },
    select: { id: true, birthDate: true, birthDateEnc: true },
  });
  for (const athlete of athletes) {
    const iso = isoFromBirthDate(athlete.birthDate);
    if (!iso || iso === PLACEHOLDER || athlete.birthDateEnc) continue;
    await prisma.athlete.update({ where: { id: athlete.id }, data: { birthDate: athlete.birthDate } });
    sealed += 1;
  }
  const audits = await prisma.dobAudit.findMany({ select: { id: true, previousBirth: true, nextBirth: true } });
  for (const audit of audits) {
    const previousIso = audit.previousBirth.slice(0, 10);
    const nextIso = audit.nextBirth.slice(0, 10);
    const previousBirth = isEncryptedBirthDate(audit.previousBirth) ? audit.previousBirth : encryptBirthDate(previousIso);
    const nextBirth = isEncryptedBirthDate(audit.nextBirth) ? audit.nextBirth : encryptBirthDate(nextIso);
    if (previousBirth === audit.previousBirth && nextBirth === audit.nextBirth) continue;
    await prisma.dobAudit.update({ where: { id: audit.id }, data: { previousBirth, nextBirth } });
    sealed += 1;
  }
  return sealed;
}
