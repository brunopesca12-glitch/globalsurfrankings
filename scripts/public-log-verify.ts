/**
 * GSR public log checker: Pacote nº 4 instr. 7 (f). Source of the single file public/audit/gsr-verify.mjs
 * (built with `node scripts/build-public-log-verifier.mjs`; a test fails if the committed file is stale).
 *
 * Usage, on any machine with Node 20 or later and nothing else installed:
 *   node gsr-verify.mjs gsr-log.json [--env staging|production] [--rpc https://public-node]
 * Prints OK, or FAIL and the first place where the log does not hold. Exit code 0 or 1.
 */
import { readFileSync } from "node:fs";
import { verifyChain, type ChainBlock, type ChainEvent, type LogEnvironment } from "@/lib/public-log/chain";
import { checkOpenings, replayRun, type LogRow, type ResultContent } from "@/lib/public-log/from-log";
import { parseAnchorData } from "@/lib/public-log/anchor-data";

export type LogExport = {
  format: "gsr-log/1";
  environment: LogEnvironment;
  blocks: ChainBlock[];
  events: ChainEvent[];
  anchors: { blockN: number; blockHash: string; chainId: number; txHash: string; address: string }[];
};

export type CheckReport = { ok: true; lines: string[] } | { ok: false; where: string; reason: string; lines: string[] };

type RpcTx = { input?: string; from?: string; to?: string | null } | null;
export type TxReader = (txHash: string) => Promise<RpcTx>;

export function rpcTxReader(url: string): TxReader {
  return async (txHash) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionByHash", params: [txHash] }),
    });
    const body = (await response.json()) as { result?: RpcTx };
    return body.result ?? null;
  };
}

export async function checkLog(file: LogExport, options: { environment?: LogEnvironment; readTx?: TxReader } = {}): Promise<CheckReport> {
  const lines: string[] = [];
  const fail = (where: string, reason: string): CheckReport => ({ ok: false, where, reason, lines });
  if (file.format !== "gsr-log/1") return fail("file", "unknown format");
  const chain = verifyChain(file.blocks, file.events, { expectedEnvironment: options.environment ?? file.environment });
  if (!chain.ok) {
    return fail(chain.failure.kind === "event" ? `event seq ${chain.failure.seq}` : `block ${chain.failure.n}`, chain.failure.reason);
  }
  lines.push(`chain: ${chain.blocks} blocks, ${chain.events} events, signatures and Merkle roots hold`);
  const rows: LogRow[] = [...file.events].sort((a, b) => a.seq - b.seq).map((event) => ({ tipo: event.tipo, conteudo: event.conteudo }));
  const seqOf = [...file.events].sort((a, b) => a.seq - b.seq).map((event) => event.seq);
  const opening = checkOpenings(rows);
  if (opening) return fail(`event seq ${seqOf[opening.index]}`, opening.reason);
  const openings = rows.filter((row) => row.tipo === "ballot_opening").length;
  lines.push(`ballots: ${openings} opened, each matches its commitment and is the final version`);
  let results = 0;
  for (const [index, row] of rows.entries()) {
    if (row.tipo !== "result") continue;
    const runId = (JSON.parse(row.conteudo) as ResultContent).run.id;
    if (!replayRun(rows, runId).match) return fail(`event seq ${seqOf[index]}`, "result does not recompute from the opened ballots");
    results += 1;
  }
  lines.push(`results: ${results} recomputed byte for byte`);
  const hashes = new Map(file.blocks.map((block) => [block.n, blockHashOf(file, block.n)]));
  for (const anchor of file.anchors) {
    if (hashes.get(anchor.blockN) !== anchor.blockHash) return fail(`stamp ${anchor.txHash}`, "stamp names a block hash that is not in the chain");
    if (!options.readTx) continue;
    const tx = await options.readTx(anchor.txHash);
    if (!tx || !tx.input) return fail(`stamp ${anchor.txHash}`, "transaction not found on the chain");
    const stamp = parseAnchorData(tx.input);
    if (!stamp || stamp.blockN !== anchor.blockN || stamp.blockHash !== anchor.blockHash) return fail(`stamp ${anchor.txHash}`, "transaction data is not this block's stamp");
  }
  lines.push(options.readTx ? `stamps: ${file.anchors.length} found on the chain` : `stamps: ${file.anchors.length} listed (pass --rpc to read them on the chain)`);
  return { ok: true, lines };
}

function blockHashOf(file: LogExport, n: number): string | undefined {
  return file.blocks.find((block) => block.n === n)?.hash;
}

async function main(argv: string[]) {
  const args = argv.slice(2);
  const path = args.find((arg, index) => !arg.startsWith("--") && !["--env", "--rpc"].includes(args[index - 1] ?? ""));
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  if (!path) {
    console.log("usage: node gsr-verify.mjs gsr-log.json [--env staging|production] [--rpc URL]");
    process.exit(2);
  }
  let file: LogExport;
  try {
    file = JSON.parse(readFileSync(path, "utf8")) as LogExport;
  } catch (error) {
    console.log(`FAIL\nfile: not valid JSON (${error instanceof Error ? error.message : "unreadable"})`);
    process.exit(1);
  }
  const rpc = flag("--rpc");
  let report: CheckReport;
  try {
    report = await checkLog(file, { environment: flag("--env") as LogEnvironment | undefined, readTx: rpc ? rpcTxReader(rpc) : undefined });
  } catch (error) {
    report = { ok: false, where: "file", reason: error instanceof Error ? error.message : "malformed", lines: [] };
  }
  for (const line of report.lines) console.log(line);
  if (report.ok) {
    console.log("OK");
    process.exit(0);
  }
  console.log(`FAIL\n${report.where}: ${report.reason}`);
  process.exit(1);
}

if (process.argv[1] && /gsr-verify\.mjs$|public-log-verify\.ts$/.test(process.argv[1])) void main(process.argv);
