/**
 * Prisma reads a required relation in a second query. If another request deletes
 * the parent row between those queries, Prisma throws instead of returning null:
 * "Inconsistent query result: Field user is required to return data, got `null`".
 * The next read no longer sees that row, so one retry is enough.
 */
export function isInconsistentRelationRead(error: unknown): boolean {
  return error instanceof Error && error.message.includes("Inconsistent query result:");
}

export async function retryInconsistentRead<T>(read: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await read();
    } catch (error) {
      last = error;
      if (!isInconsistentRelationRead(error) || attempt === attempts - 1) throw error;
    }
  }
  throw last;
}
