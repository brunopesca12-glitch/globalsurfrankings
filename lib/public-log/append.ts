import type { Prisma, PrismaClient } from "@prisma/client";
import { canonicalize } from "@/lib/public-log/jcs";
import { sha256HexOf } from "@/lib/public-log/hash";
import { assertEventContent, type EventType } from "@/lib/public-log/event-types";

type Writer = Pick<Prisma.TransactionClient, "$executeRaw"> | Pick<PrismaClient, "$executeRaw">;

export type PreparedEvent = { type: EventType; content: string; contentHash: string };

/** Canonical text and its hash, computed in the app so the insert is one statement. */
export function prepareEvent(type: EventType, content: Record<string, unknown>): PreparedEvent {
  assertEventContent(type, content);
  const text = canonicalize(content, { integersOnly: true });
  return { type, content: text, contentHash: sha256HexOf(text) };
}

/**
 * Pacote nº 4, instr. 1: one INSERT, inside the caller's transaction, nothing else.
 * Exactly one database round trip (tests/public-log-append-db.test.ts counts it). No read,
 * no lock, no sequence wait: the gap-free number is given later by the sealer.
 */
export async function appendEvent(tx: Writer, type: EventType, content: Record<string, unknown>): Promise<void> {
  const event = prepareEvent(type, content);
  await tx.$executeRaw`INSERT INTO "PublicLogEvent" ("type", "content", "contentHash") VALUES (${event.type}::"PublicLogEventType", ${event.content}, ${event.contentHash})`;
}

/** Several events of one state change, still one INSERT statement. */
export async function appendEvents(
  tx: Writer,
  events: readonly { type: EventType; content: Record<string, unknown> }[],
): Promise<void> {
  if (events.length === 0) return;
  const prepared = events.map((event) => prepareEvent(event.type, event.content));
  const types = prepared.map((event) => event.type);
  const contents = prepared.map((event) => event.content);
  const hashes = prepared.map((event) => event.contentHash);
  await tx.$executeRaw`INSERT INTO "PublicLogEvent" ("type", "content", "contentHash")
    SELECT t::"PublicLogEventType", c, h FROM unnest(${types}::text[], ${contents}::text[], ${hashes}::text[]) WITH ORDINALITY AS x(t, c, h, o) ORDER BY o`;
}
