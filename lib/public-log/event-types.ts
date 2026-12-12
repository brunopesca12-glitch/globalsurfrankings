/**
 * Event types of the public log: exactly the rows of Pacote nº 4, Apêndice A ("Tipo de evento Art. 50"),
 * PACOTE_4_LOG_PUBLICO_2026-12-11.txt lines 183-203. Nothing else (Pacote nº 4 line 12, line 69, line 170).
 *
 * A row that names two acts ("claim e confirmação", "retirada de onda, admissão à pilha",
 * "cédula (compromisso, abertura)", "penalidade e decisão", "propostas e votos") is two types, following the
 * Apêndice A example, whose event type is "ballot_commitment" (line 177). "resultado (versão 1 e adendos)"
 * is one type with a version number in its content. Changing this list is a governance act (Apêndice B,
 * line 217: "tipos de evento só mudam por governança"); the migration's enum and CHECK mirror it.
 */
export const EVENT_TYPES = [
  // envio (hash do original, hash da versão exibida, versão da declaração)
  "submission",
  // claim e confirmação, Art. 11
  "claim",
  "confirmation",
  // retirada de onda, admissão à pilha
  "wave_withdrawal",
  "stack_admission",
  // atribuição de ondas a juízes
  "judge_assignment",
  // cédula (compromisso, abertura)
  "ballot_commitment",
  "ballot_opening",
  // dever de julgar cumprido, Art. 17
  "judging_duty_fulfilled",
  // ondas de verificação do Eye score, Art. 18
  "eye_verification",
  // resultado (versão 1 e adendos)
  "result",
  // penalidade e decisão, Art. 44
  "penalty",
  "decision",
  // versão das regras de cada rodada
  "round_rules_version",
  // propostas e votos de governança, Art. 46
  "governance_proposal",
  "governance_vote",
  // arquivo de liquidação, Art. 26
  "settlement_file",
  // troca de chave
  "key_rotation",
  // carimbo (âncora) de um bloco, Art. 50 / Apêndice A: block n, block hash, chain, transaction (ORDEM 12/12, Kai 16:38 item 6)
  "anchor",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

/**
 * Members every content of a type must carry. Kept small on purpose: Phase 1 fixes the envelope,
 * Phase 2 (instr. 4, 6, 7) fixes the published shape of ballots and stamps.
 */
export const REQUIRED_MEMBERS: Record<EventType, readonly string[]> = {
  submission: ["entry", "round", "contest", "submittedAtMs", "originalSha256", "displayedSha256", "declarationVersion"],
  claim: ["entry"],
  confirmation: ["entry"],
  wave_withdrawal: ["entry", "reason"],
  stack_admission: ["entry"],
  judge_assignment: ["round", "ballots"],
  ballot_commitment: ["action", "round", "commitment"],
  ballot_opening: ["run", "judge", "round", "ballot", "salt", "commitment"],
  judging_duty_fulfilled: ["run", "entry", "wave"],
  eye_verification: ["duel"],
  result: ["version", "run", "aggregation", "output"],
  penalty: ["stage", "case"],
  decision: ["case", "decision"],
  round_rules_version: ["round", "rulesVersion"],
  governance_proposal: ["proposal"],
  governance_vote: ["proposal", "vote"],
  settlement_file: ["period", "fileSha256"],
  key_rotation: ["oldPublicKey", "newPublicKey", "signatureByOldKey"],
  anchor: ["blockN", "blockHash", "chainId", "txHash"],
};

/**
 * Names that would put a person's identity in a permanent record. Personal data can be erased
 * (Apêndice B, line 208-209); the log keeps opaque ids and hashes only.
 */
const FORBIDDEN_MEMBERS = new Set(["email", "name", "displayName", "userId", "phone", "birthDate", "ip", "ipAddress"]);

export class EventContentError extends Error {}

function walk(value: unknown, path: string) {
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`));
    return;
  }
  for (const [key, member] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_MEMBERS.has(key)) throw new EventContentError(`personal field "${key}" at ${path}`);
    walk(member, `${path}.${key}`);
  }
}

export function assertEventContent(type: string, content: unknown): asserts type is EventType {
  if (!isEventType(type)) throw new EventContentError(`unknown event type "${type}"`);
  if (content === null || typeof content !== "object" || Array.isArray(content)) {
    throw new EventContentError(`${type}: content must be an object`);
  }
  for (const key of REQUIRED_MEMBERS[type]) {
    if (!(key in (content as Record<string, unknown>))) throw new EventContentError(`${type}: missing "${key}"`);
  }
  walk(content, "$");
}
