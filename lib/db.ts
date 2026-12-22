import { PrismaClient } from "@prisma/client";
import { includeBirthDateEncInArgs, openBirthDatesInResult, sealBirthDatesInArgs } from "@/lib/dob-prisma";
import { retryInconsistentRead } from "@/lib/inconsistent-read";

const RELATION_READS = new Set(["findMany", "findUnique", "findFirst", "findUniqueOrThrow", "findFirstOrThrow"]);

function makeClient() {
  const base = new PrismaClient();
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query, operation, model }) {
          sealBirthDatesInArgs(args, model);
          const encMarks = includeBirthDateEncInArgs(args);
          const run = async () => openBirthDatesInResult(await query(args), encMarks);
          // A concurrent delete can make a required relation read come back null.
          // The next read no longer includes that row.
          if (RELATION_READS.has(operation)) return retryInconsistentRead(run);
          return run();
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = (globalForPrisma.prisma ?? makeClient()) as unknown as PrismaClient;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
