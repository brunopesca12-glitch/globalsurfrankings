import { birthDateFromStored, encryptBirthDate, isoFromBirthDate } from "@/lib/dob-crypto";

const PLACEHOLDER = new Date("1970-01-01T00:00:00.000Z");

function sealRecord(record: Record<string, unknown>, athlete: boolean) {
  const iso = isoFromBirthDate(record.birthDate as Date | string | null | undefined);
  if (!iso) return;
  record.birthDateEnc = encryptBirthDate(iso);
  record.birthDate = athlete ? PLACEHOLDER : null;
}

function walkSeal(value: unknown) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach(walkSeal);
    return;
  }
  const record = value as Record<string, unknown>;
  if ("birthDate" in record || "birthDateEnc" in record) {
    const athlete = "slug" in record || "displayName" in record || "sex" in record;
    sealRecord(record, athlete);
  }
  for (const child of Object.values(record)) walkSeal(child);
}

function walkOpen(value: unknown) {
  if (!value || typeof value !== "object") return;
  if (value instanceof Date) return;
  if (Array.isArray(value)) {
    value.forEach(walkOpen);
    return;
  }
  const record = value as Record<string, unknown>;
  if ("birthDateEnc" in record || "birthDate" in record) {
    const opened = birthDateFromStored({
      birthDate: record.birthDate as Date | string | null,
      birthDateEnc: typeof record.birthDateEnc === "string" ? record.birthDateEnc : null,
    });
    if (opened) record.birthDate = opened;
  }
  for (const child of Object.values(record)) walkOpen(child);
}

export function sealBirthDatesInArgs(args: unknown) {
  if (!args || typeof args !== "object") return;
  const record = args as Record<string, unknown>;
  if (record.data) walkSeal(record.data);
  if (record.create) walkSeal(record.create);
  if (record.update) walkSeal(record.update);
}

export function openBirthDatesInResult(result: unknown) {
  walkOpen(result);
  return result;
}
