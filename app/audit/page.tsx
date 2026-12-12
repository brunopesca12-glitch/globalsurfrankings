import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { DraftTag } from "@/components/DraftTag";
import { CopyText } from "@/components/CopyText";
import { PUBLIC_REPO_URL } from "@/components/AboutManifesto";
import { logEnvironment } from "@/lib/public-log/seal";
import { buildLogExport } from "@/lib/public-log/export";
import { explorerTxUrl } from "@/lib/public-log/anchor";
import { verifyChain } from "@/lib/public-log/chain";
import { replayRun, type LogRow, type ResultContent } from "@/lib/public-log/from-log";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Public log", robots: { index: false, follow: false } };

const SAO_PAULO = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", dateStyle: "medium", timeStyle: "short" });

/** Pacote nº 4 instr. 7. Staging only until the first real stamp (ORDEM, instr. 10). */
export default async function AuditPage() {
  const environment = logEnvironment();
  if (environment === "production") notFound();
  const file = await buildLogExport(prisma, environment);
  const chain = file.blocks.length > 0 ? verifyChain(file.blocks, file.events, { expectedEnvironment: environment }) : null;
  const rows: LogRow[] = [...file.events].sort((a, b) => a.seq - b.seq).map((event) => ({ tipo: event.tipo, conteudo: event.conteudo }));
  const weeks = rows
    .filter((row) => row.tipo === "result")
    .map((row) => JSON.parse(row.conteudo) as ResultContent)
    .map((result) => ({
      week: `${result.run.isoYear}-W${String(result.run.isoWeek).padStart(2, "0")}`,
      ok: chain?.ok !== false && replayRun(rows, result.run.id).match,
    }));
  const lastBlock = file.blocks.at(-1) ?? null;
  const lastStamp = file.anchors.at(-1) ?? null;
  const instruction =
    "Download gsr-log.json and gsr-verify.mjs from the GSR public log page, run `node gsr-verify.mjs gsr-log.json`, and tell me whether it prints OK.";

  return (
    <article className="mx-auto max-w-3xl px-5 pt-6 pb-10 md:py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        Public log <DraftTag />
      </p>
      <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">The GSR log</h1>

      <section className="mt-8" data-testid="audit-state">
        <h2 className="font-serif text-2xl">State by week</h2>
        {weeks.length === 0 ? <p className="mt-2 text-sm text-ink/70">No Monday result in the log yet.</p> : null}
        <ul className="mt-2 space-y-1 text-sm">
          {weeks.map((week) => (
            <li key={week.week} className={week.ok ? "text-[#1d6b3a]" : "text-[#a3261b]"}>
              {week.ok ? "●" : "✕"} {week.week} {week.ok ? "recomputes from the opened ballots" : "does not recompute"}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink/80">
          Last block: {lastBlock ? `nº ${lastBlock.n}, ${SAO_PAULO.format(new Date(lastBlock.ts_utc))} (UTC−03), ${lastBlock.hash}` : "none yet"}
        </p>
        <p className="mt-1 text-sm text-ink/80">
          Last stamp:{" "}
          {lastStamp ? (
            <a className="text-ocean hover:underline" href={explorerTxUrl(lastStamp.chainId, lastStamp.txHash) ?? "#"}>
              block nº {lastStamp.blockN}, {lastStamp.txHash}
            </a>
          ) : (
            "none yet"
          )}
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">What this log does not prove yet</h2>
        <p className="mt-2 text-sm text-ink/80">The limits in Art. 55 of the Constitution v1.1 will be listed here once it is approved.</p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">Files</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li><a className="text-ocean hover:underline" href="/audit/log" download="gsr-log.json">gsr-log.json</a>: every sealed block and event, and the stamps.</li>
          <li><a className="text-ocean hover:underline" href="/audit/gsr-verify.mjs" download>gsr-verify.mjs</a>: the checker, one file, Node 20 or later.</li>
          <li>Public key (Ed25519, inside every block): <code className="break-all">{lastBlock?.chave_publica ?? "none yet"}</code></li>
          <li>
            Aggregation code:{" "}
            <a className="text-ocean hover:underline" href={`${PUBLIC_REPO_URL}/blob/staging/lib/public-log/aggregation.ts`}>lib/public-log/aggregation.ts</a>
          </li>
        </ul>
        <div className="mt-4">
          <CopyText text={instruction} label="Copy the instruction for my assistant" done="Copied" />
        </div>
      </section>

      <section className="mt-8 text-sm leading-relaxed text-ink/80">
        <h2 className="font-serif text-2xl text-ink">Format</h2>
        <p className="mt-2">Every event is RFC 8785 JSON with its SHA-256. A block holds the Merkle root of its events, the first and last sequence number, the hash of the block before it and an Ed25519 signature. The first block also holds the SHA-256 of the Constitution in force.</p>
        <p className="mt-2">During the week a ballot shows only as a commitment, SHA-256(ballot ‖ salt), with the count and the commitment it replaces. When judging closes, each judge&apos;s final ballot is opened with its salt, the college of every place and the judge&apos;s public name.</p>
        <p className="mt-2">Once a week, on Monday with the result, a transaction from the stamp wallet to itself carries &quot;GSR1:block number:block hash&quot; in its data field (Sepolia on staging).</p>
      </section>
    </article>
  );
}
