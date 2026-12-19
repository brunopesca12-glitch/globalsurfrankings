import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { TERMS_VERSION } from "@/lib/legal";
import { guardianLinkLocale } from "@/lib/locale-path";

export const CONSENT_RETENTION_MS = 5 * 365.25 * 24 * 60 * 60 * 1000;
export const MANAGE_TTL_MS = CONSENT_RETENTION_MS;

export const GUARDIAN_VIDEO_LICENSE_VERSION = "2026-12-04";

/** Judging and ranking only. No public display and no promotion. */
export const GUARDIAN_VIDEO_LICENSE =
  "I grant GSR a license to use this surfer's videos only for judging and ranking. The license does not include public display or promotion.";

export const GUARDIAN_VIDEO_LICENSE_PT =
  "Concedo à GSR uma licença para usar os vídeos deste surfista só no julgamento e no ranking. A licença não inclui exibição pública nem promoção.";

export const CONSENT_STATEMENTS = {
  authority: "I am 18 or older and I have legal authority over this surfer.",
  account: "GSR may store the nickname, email, and date of birth to run the account.",
  judges:
    "Judges see the video. The public does not, while the surfer is under 18. Judging is part of taking part. A 13–17 account that sends a wave must also judge: every 3 judgments you seal earn 1 entry, banked across the season, and a wave sent without a credit is held back from the weekly verdict. Judgments are drawn from other surfers' waves with no filter by age, so a 13–17 judge may see waves by adults and by other teens, including Biggest Paddle-In Wave. The guardian accepts this when accepting the Terms.",
  license: GUARDIAN_VIDEO_LICENSE,
  validation:
    "Every wave this surfer enters goes through the same automated technical validation as every other athlete, including surfers under 18. Frames from the file are processed to check the title, the whole wave, duplicates, and that the surfer matches this profile.",
  closed: "The profile and videos stay closed after the 18th birthday until the surfer opts in.",
  record: "This consent record is kept for five years, then deleted.",
} as const;

export const CONSENT_STATEMENTS_PT = {
  authority: "Tenho 18 anos ou mais e tenho autoridade legal sobre este surfista.",
  account: "A GSR pode guardar o apelido, o e-mail e a data de nascimento para operar a conta.",
  judges:
    "Os juízes veem o vídeo. O público não vê, enquanto o surfista tiver menos de 18 anos. Julgar faz parte de participar. Uma conta de 13 a 17 anos que envia uma onda também julga: cada 3 julgamentos selados valem 1 envio, acumulados ao longo da temporada, e uma onda enviada sem crédito fica retida e não entra no veredito semanal. Os julgamentos usam ondas de outros surfistas, sem filtro por idade; quem tem 13 a 17 anos pode ver ondas de adultos e de outros menores, inclusive da Maior Onda Remada. O responsável aceita isso ao aceitar os Termos.",
  license: GUARDIAN_VIDEO_LICENSE_PT,
  validation:
    "Toda onda que este surfista inscreve passa pela mesma validação técnica automática que qualquer outro atleta, inclusive surfistas com menos de 18 anos. Quadros do arquivo são processados para conferir o título, a onda inteira, duplicatas e se o surfista corresponde a este perfil.",
  closed: "O perfil e os vídeos permanecem fechados depois dos 18 anos até o surfista optar.",
  record: "Este registro de consentimento é guardado por cinco anos e depois apagado.",
} as const;

export type ConsentLocale = "en" | "pt";

export function consentStatements(locale: ConsentLocale) {
  return locale === "pt" ? CONSENT_STATEMENTS_PT : CONSENT_STATEMENTS;
}

export function licenseTextFor(locale: ConsentLocale): string {
  return locale === "pt" ? GUARDIAN_VIDEO_LICENSE_PT : GUARDIAN_VIDEO_LICENSE;
}

export function termsAcceptanceLine(locale: ConsentLocale): string {
  return locale === "pt"
    ? "Sou o responsável e aceito os Termos de uso por esta conta. Essa marcação é separada das declarações acima."
    : "I am the guardian, and I accept the Terms of Use for this account. That tick is separate from the statements above.";
}

/** The exact text shown on the acceptance form. */
export function shownConsentText(locale: ConsentLocale): string {
  return [...Object.values(consentStatements(locale)), termsAcceptanceLine(locale)].join("\n");
}

export function consentText(locale: ConsentLocale = "en"): string {
  return Object.values(consentStatements(locale)).join("\n");
}

export function consentSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = (env.GSR_CONSENT_HMAC_SECRET || env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  if (secret) return secret;
  if (env.VERCEL_ENV === "production" || env.NODE_ENV === "production") {
    throw new Error("GSR_CONSENT_HMAC_SECRET is required to record guardian consent.");
  }
  return "dev-consent-secret";
}

export const GUARDIAN_ACCEPT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const GUARDIAN_DELETE_TTL_MS = 365 * 24 * 60 * 60 * 1000;

export type GuardianPurpose = "ACCEPT" | "DELETE" | "MANAGE";

export type GuardianPayload = {
  purpose: GuardianPurpose;
  userId: string;
  exp: number;
  nonce: string;
};

export function hashGuardianToken(token: string): string {
  return createHmac("sha256", "gsr-guardian-token").update(token).digest("hex");
}

/** Keyed hash. A dictionary of emails does not recover this without the secret. */
export function subjectEmailHash(email: string, secret = consentSecret()): string {
  return createHmac("sha256", secret).update(email.trim().toLowerCase()).digest("hex");
}

export function consentTextHash(text = consentText(), secret = consentSecret()): string {
  return createHmac("sha256", secret).update(text).digest("hex");
}

export function consentPurgeAfter(acceptedAt: Date): Date {
  return new Date(acceptedAt.getTime() + CONSENT_RETENTION_MS);
}

/** Browsers post hidden text with CRLF. Both sides become LF before compare and hash. */
export function normalizeConsentNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

/** The text the form shows, plus the version and hash of the normalized text. */
export function guardianConsentBundle(locale: ConsentLocale) {
  const text = normalizeConsentNewlines(shownConsentText(locale));
  return {
    locale,
    version: GUARDIAN_VIDEO_LICENSE_VERSION,
    text,
    hash: consentTextHash(text),
  };
}

/**
 * The cookie is not an input. An English link stays English, a /pt link stays Portuguese.
 * Line breaks are normalized on the canonical text and the posted text before they are
 * compared and before the hash is calculated. The stored text is the normalized one.
 */
export function validateGuardianConsentSubmission(input: {
  pathname: string;
  locale: string;
  version: string;
  text: string;
  hash: string;
}): { ok: true; locale: ConsentLocale; version: string; text: string; hash: string } | { ok: false; reason: "stale" | "invalid" } {
  const locale = guardianLinkLocale(input.pathname);
  const canonical = normalizeConsentNewlines(shownConsentText(locale));
  const hash = consentTextHash(canonical);
  if (input.version !== GUARDIAN_VIDEO_LICENSE_VERSION || input.hash !== hash) return { ok: false, reason: "stale" };
  if (input.locale !== locale) return { ok: false, reason: "invalid" };
  const received = normalizeConsentNewlines(input.text);
  if (received !== canonical || consentTextHash(received) !== hash) return { ok: false, reason: "invalid" };
  return { ok: true, locale, version: GUARDIAN_VIDEO_LICENSE_VERSION, text: canonical, hash };
}

export function guardianSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = (env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  if (secret) return secret;
  if (env.VERCEL_ENV === "production" || env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is required to sign guardian links.");
  }
  return "dev-guardian-secret";
}

export function issueGuardianToken(input: {
  userId: string;
  purpose: GuardianPurpose;
  secret: string;
  now?: Date;
  ttlMs?: number;
}): { token: string; tokenHash: string; expiresAt: Date } {
  const now = input.now ?? new Date();
  const ttl =
    input.ttlMs ??
    (input.purpose === "ACCEPT" ? GUARDIAN_ACCEPT_TTL_MS : input.purpose === "MANAGE" ? MANAGE_TTL_MS : GUARDIAN_DELETE_TTL_MS);
  const payload: GuardianPayload = {
    purpose: input.purpose,
    userId: input.userId,
    exp: now.getTime() + ttl,
    nonce: randomBytes(16).toString("base64url"),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", input.secret).update(body).digest("base64url");
  const token = `${body}.${sig}`;
  return { token, tokenHash: hashGuardianToken(token), expiresAt: new Date(payload.exp) };
}

export function verifyGuardianToken(
  token: string,
  secret: string,
  now = new Date(),
): { ok: true; payload: GuardianPayload } | { ok: false; reason: "bad-signature" | "malformed" | "expired" } {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "malformed" };
  const [body, sig] = parts;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return { ok: false, reason: "bad-signature" };
  let payload: GuardianPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as GuardianPayload;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!payload || (payload.purpose !== "ACCEPT" && payload.purpose !== "DELETE" && payload.purpose !== "MANAGE")) {
    return { ok: false, reason: "malformed" };
  }
  if (!payload.userId || !payload.nonce || typeof payload.exp !== "number") return { ok: false, reason: "malformed" };
  if (payload.exp <= now.getTime()) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}

export function assessStoredGuardianToken(
  row: { expiresAt: Date; usedAt: Date | null; purpose: GuardianPurpose; userId: string } | null,
  payload: Pick<GuardianPayload, "purpose" | "userId" | "exp"> | null,
  now: Date,
): "missing" | "used" | "expired" | "mismatch" | "ok" {
  if (!row || !payload) return "missing";
  if (row.usedAt && row.purpose !== "MANAGE") return "used";
  if (row.expiresAt.getTime() <= now.getTime() || payload.exp <= now.getTime()) return "expired";
  if (row.purpose !== payload.purpose || row.userId !== payload.userId) return "mismatch";
  return "ok";
}

export function requestClientIp(forwardedFor: string | null | undefined): string {
  const first = (forwardedFor ?? "").split(",")[0]?.trim() ?? "";
  if (!first || first.length > 80) return "unknown";
  return first;
}

/** English links stay on /guardian. The Portuguese block uses /pt/guardian. */
export function guardianLocaleUrl(url: string, locale: "en" | "pt"): string {
  const parsed = new URL(url);
  const bare = parsed.pathname === "/pt" ? "/" : parsed.pathname.startsWith("/pt/") ? parsed.pathname.slice(3) : parsed.pathname;
  parsed.pathname = locale === "pt" ? (bare === "/" ? "/pt" : `/pt${bare}`) : bare || "/";
  return parsed.toString();
}

/** Judging sentence, then the license checkbox, in the order /guardian/manage shows them. */
export function renewalConsentFields(locale: ConsentLocale) {
  const license = licenseTextFor(locale);
  const text = [consentStatements(locale).judges, license].join("\n");
  return {
    choices: text,
    licenseText: license,
    licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
    consentTextHash: consentTextHash(text),
    consentLocale: locale,
    shownText: text,
  };
}

/** A revoked consent is not an old license waiting to be renewed. */
export function guardianManageNotice(
  row: { revokedAt: Date | null; licenseVersion: string | null } | null,
): "current" | "renew" | "revoked" {
  if (!row || row.revokedAt) return "revoked";
  return guardianLicenseCoversEntry(row.licenseVersion) ? "current" : "renew";
}

export function guardianConsentLetter(input: {
  nickname: string;
  acceptUrl: string;
  deleteUrl: string;
  manageUrl: string;
  termsVersion?: string;
  band: "under-13" | "13-15" | "16-17";
}): { subject: string; text: string } {
  const version = input.termsVersion ?? TERMS_VERSION;
  const bandLine =
    input.band === "16-17" ? "They are 16 or 17." : input.band === "13-15" ? "They are 13, 14, or 15." : "";
  const bandLinePt =
    input.band === "16-17"
      ? "Essa pessoa tem 16 ou 17 anos."
      : input.band === "13-15"
        ? "Essa pessoa tem 13, 14 ou 15 anos."
        : "";
  return {
    subject: "A guardian's acceptance is needed for a GSR account / Aceite de um responsável para uma conta GSR",
    text: [
      `${input.nickname} asked to join Global Surf Rankings.`,
      bandLine,
      "The account stays private until you accept. Their public name is a nickname.",
      "",
      `Accept the Terms of Use (version ${version}) for them:`,
      guardianLocaleUrl(input.acceptUrl, "en"),
      "",
      "This accept link expires in 7 days and works once.",
      "",
      "I don't authorize this, delete the account:",
      guardianLocaleUrl(input.deleteUrl, "en"),
      "Deletion removes the account and keeps the consent record.",
      "",
      "This delete link expires in 365 days and works once.",
      "",
      "To revoke consent or delete the account later, use this link. It works more than once:",
      guardianLocaleUrl(input.manageUrl, "en"),
      "",
      "Judges see the video. The public profile stays closed until the surfer is 18 and opts in.",
      `You grant a license, version ${GUARDIAN_VIDEO_LICENSE_VERSION}, to use the videos only for judging and ranking. That license does not include public display or promotion.`,
      "The consent record is kept for five years.",
      "",
      "Português",
      "",
      `${input.nickname} pediu para entrar no Global Surf Rankings.`,
      bandLinePt,
      "A conta fica privada até você aceitar. O nome público é um apelido.",
      "",
      `Aceite os Termos de Uso (versão ${version}) por essa pessoa:`,
      guardianLocaleUrl(input.acceptUrl, "pt"),
      "",
      "Este link de aceite expira em 7 dias e funciona uma vez.",
      "",
      "Não autorizo, apagar a conta:",
      guardianLocaleUrl(input.deleteUrl, "pt"),
      "A exclusão remove a conta e mantém o registro do consentimento.",
      "",
      "Este link de exclusão expira em 365 dias e funciona uma vez.",
      "",
      "Para revogar o consentimento ou apagar a conta depois, use este link. Ele funciona mais de uma vez:",
      guardianLocaleUrl(input.manageUrl, "pt"),
      "",
      "Os juízes veem o vídeo. O perfil público fica fechado até o surfista completar 18 anos e optar por abrir.",
      `Você concede uma licença, versão ${GUARDIAN_VIDEO_LICENSE_VERSION}, para usar os vídeos só no julgamento e no ranking. Essa licença não inclui exibição pública nem promoção.`,
      "O registro do consentimento é guardado por cinco anos.",
      "",
      "GSR",
    ].join("\n"),
  };
}

/** Terms acceptance stored on the guardian's consent record, not on the minor's account. */
/** True only when the stored license is the current judging-and-ranking version. */
export function guardianLicenseCoversEntry(licenseVersion: string | null | undefined): boolean {
  return licenseVersion === GUARDIAN_VIDEO_LICENSE_VERSION;
}

export function guardianConsentFields(input: {
  guardianEmail: string;
  guardianName: string;
  relationship: string;
  termsVersion: string;
  acceptedAt: Date;
  ipAddress: string;
  userAgent: string;
}) {
  return {
    ...input,
    licenseText: GUARDIAN_VIDEO_LICENSE,
    licenseVersion: GUARDIAN_VIDEO_LICENSE_VERSION,
  };
}

/** Proof stored on GuardianConsent. These fields stay after the user row is gone. */
export type ConsentProof = {
  guardianEmail: string;
  termsVersion: string;
  acceptedAt: string;
  ipAddress: string;
  userAgent: string;
  subjectEmailHash: string;
  signupBand: string;
};

export function consentProof(input: ConsentProof): ConsentProof {
  return { ...input };
}
