import { PrismaClient } from "@prisma/client";
import { openBirthDatesInResult, sealBirthDatesInArgs } from "@/lib/dob-prisma";

function makeClient() {
  const base = new PrismaClient();
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          sealBirthDatesInArgs(args);
          const result = await query(args);
          return openBirthDatesInResult(result);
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
