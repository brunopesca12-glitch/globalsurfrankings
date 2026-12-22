import { birthDateFromStored, encryptBirthDate, isoFromBirthDate } from "@/lib/dob-crypto";

const PLACEHOLDER = new Date("1970-01-01T00:00:00.000Z");

function sealRecord(record: Record<string, unknown>, athlete: boolean) {
  const iso = isoFromBirthDate(record.birthDate as Date | string | null | undefined);
  if (!iso) return;
  record.birthDateEnc = encryptBirthDate(iso);
  record.birthDate = athlete ? PLACEHOLDER : null;
}

type BirthModel = "User" | "Athlete" | null;

function relationModel(key: string, current: BirthModel): BirthModel {
  if (key === "athlete") return "Athlete";
  if (key === "user") return "User";
  return current;
}

function walkSeal(value: unknown, model: BirthModel) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => walkSeal(item, model));
    return;
  }
  const record = value as Record<string, unknown>;
  if (("birthDate" in record || "birthDateEnc" in record) && model) {
    sealRecord(record, model === "Athlete");
  }
  for (const [key, child] of Object.entries(record)) walkSeal(child, relationModel(key, model));
}

function walkOpen(value: unknown) {
  if (!value || typeof value !== "object") return;
  if (value instanceof Date) return;
  if (Array.isArray(value)) {
    value.forEach(walkOpen);
    return;
  }
  const record = value as Record<string, unknown>;
  if ("birthDate" in record) {
    const opened = birthDateFromStored({
      birthDate: record.birthDate as Date | string | null,
      birthDateEnc: typeof record.birthDateEnc === "string" ? record.birthDateEnc : null,
    });
    if (opened) record.birthDate = opened;
  }
  for (const child of Object.values(record)) walkOpen(child);
}

export function sealBirthDatesInArgs(args: unknown, model?: string) {
  if (!args || typeof args !== "object") return;
  const kind: BirthModel = model === "Athlete" || model === "User" ? model : null;
  const record = args as Record<string, unknown>;
  if (record.data) walkSeal(record.data, kind);
  if (record.create) walkSeal(record.create, kind);
  if (record.update) walkSeal(record.update, kind);
}

type EncMark = { added?: true; kids: Record<string, EncMark> };

function childMark(marks: EncMark, key: string): EncMark {
  const existing = marks.kids[key];
  if (existing) return existing;
  const created: EncMark = { kids: {} };
  marks.kids[key] = created;
  return created;
}

function markSelect(select: Record<string, unknown>, marks: EncMark) {
  if (select.birthDate === true && select.birthDateEnc !== true) {
    select.birthDateEnc = true;
    marks.added = true;
  }
  for (const [key, value] of Object.entries(select)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    markNode(value as Record<string, unknown>, childMark(marks, key));
  }
}

function markNode(node: Record<string, unknown>, marks: EncMark) {
  if (node.select && typeof node.select === "object" && !Array.isArray(node.select)) {
    markSelect(node.select as Record<string, unknown>, marks);
  }
  if (node.include && typeof node.include === "object" && !Array.isArray(node.include)) {
    for (const [key, value] of Object.entries(node.include as Record<string, unknown>)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      markNode(value as Record<string, unknown>, childMark(marks, key));
    }
  }
  if (node.omit && typeof node.omit === "object" && !Array.isArray(node.omit)) {
    const omit = node.omit as Record<string, unknown>;
    if (omit.birthDate !== true && omit.birthDateEnc === true) {
      delete omit.birthDateEnc;
      marks.added = true;
    }
  }
}

/**
 * A select of birthDate without birthDateEnc returns the stored placeholder
 * (1970-01-01 on an athlete, null on a user). Add the ciphertext so the read
 * can decrypt, and remember where it was added so the caller still sees only
 * the fields it asked for.
 */
export function includeBirthDateEncInArgs(args: unknown): EncMark {
  const marks: EncMark = { kids: {} };
  if (!args || typeof args !== "object") return marks;
  markNode(args as Record<string, unknown>, marks);
  return marks;
}

function stripAddedEnc(value: unknown, marks: EncMark) {
  if (!value || typeof value !== "object" || value instanceof Date) return;
  if (Array.isArray(value)) {
    value.forEach((item) => stripAddedEnc(item, marks));
    return;
  }
  const record = value as Record<string, unknown>;
  if (marks.added) delete record.birthDateEnc;
  for (const [key, child] of Object.entries(marks.kids)) {
    if (key in record) stripAddedEnc(record[key], child);
  }
}

export function openBirthDatesInResult(result: unknown, marks?: EncMark) {
  walkOpen(result);
  if (marks) stripAddedEnc(result, marks);
  return result;
}
