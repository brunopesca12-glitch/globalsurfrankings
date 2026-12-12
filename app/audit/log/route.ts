import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { logEnvironment } from "@/lib/public-log/seal";
import { buildLogExport } from "@/lib/public-log/export";

export const dynamic = "force-dynamic";

/** The whole sealed log as one file, for the checker (Pacote nº 4 instr. 7 a). Staging only until launch. */
export async function GET() {
  const environment = logEnvironment();
  if (environment === "production") notFound();
  const file = await buildLogExport(prisma, environment);
  return new Response(JSON.stringify(file, null, 1), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="gsr-log.json"',
      "Cache-Control": "no-store",
    },
  });
}
