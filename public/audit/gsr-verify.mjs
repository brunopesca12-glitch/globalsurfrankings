// GSR public log checker. Usage: node gsr-verify.mjs gsr-log.json [--env staging|production] [--rpc URL]. Generated from scripts/public-log-verify.ts; do not edit.

// scripts/public-log-verify.ts
import { readFileSync } from "node:fs";

// lib/public-log/jcs.ts
var CanonicalJsonError = class extends Error {
};
function compareUtf16(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function serialize(value, path, integersOnly) {
  if (value === null) return "null";
  switch (typeof value) {
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) throw new CanonicalJsonError(`non-finite number at ${path}`);
      if (integersOnly && !Number.isSafeInteger(value)) throw new CanonicalJsonError(`non-integer number at ${path}`);
      return JSON.stringify(value);
    case "string":
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) {
        return `[${value.map((item, index) => serialize(item, `${path}[${index}]`, integersOnly)).join(",")}]`;
      }
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) {
        throw new CanonicalJsonError(`not a plain object at ${path}`);
      }
      const record = value;
      const keys = Object.keys(record).sort(compareUtf16);
      const parts = [];
      for (const key of keys) {
        const member = record[key];
        if (member === void 0) throw new CanonicalJsonError(`undefined member at ${path}.${key}`);
        parts.push(`${JSON.stringify(key)}:${serialize(member, `${path}.${key}`, integersOnly)}`);
      }
      return `{${parts.join(",")}}`;
    }
    default:
      throw new CanonicalJsonError(`unsupported ${typeof value} at ${path}`);
  }
}
function canonicalize(value, options = {}) {
  return serialize(value, "$", options.integersOnly ?? false);
}

// lib/public-log/hash.ts
import { createHash } from "node:crypto";
function sha256HexOf(data) {
  const hash = createHash("sha256");
  if (typeof data === "string") hash.update(data, "utf8");
  else hash.update(data);
  return hash.digest("hex");
}

// lib/public-log/merkle.ts
import { createHash as createHash2 } from "node:crypto";
function sha256(...parts) {
  const hash = createHash2("sha256");
  for (const part of parts) hash.update(part);
  return hash.digest();
}
var LEAF = Uint8Array.of(0);
var NODE = Uint8Array.of(1);
function leafHash(data) {
  return sha256(LEAF, Buffer.from(data, "utf8"));
}
function largestPowerOfTwoBelow(n) {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}
function treeHash(leaves) {
  if (leaves.length === 1) return leaves[0];
  const k = largestPowerOfTwoBelow(leaves.length);
  return sha256(NODE, treeHash(leaves.slice(0, k)), treeHash(leaves.slice(k)));
}
function orderedMerkleRoot(records) {
  if (records.length === 0) return sha256().toString("hex");
  return treeHash(records.map(leafHash)).toString("hex");
}

// lib/public-log/keys.ts
import { createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto";
function verifySignature(publicKey, message, signature) {
  try {
    const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: publicKey }, format: "jwk" });
    return edVerify(null, Buffer.from(message, "utf8"), key, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}

// lib/public-log/chain.ts
var ZERO_HASH = "0".repeat(64);
function eventRecord(event) {
  return canonicalize({ seq: event.seq, tipo: event.tipo, ts_utc: event.ts_utc, hash: event.hash }, { integersOnly: true });
}
function signedBlockText(block) {
  const body = {
    n: block.n,
    prev: block.prev,
    raiz: block.raiz,
    de: block.de,
    ate: block.ate,
    ts_utc: block.ts_utc,
    ambiente: block.ambiente,
    chave_publica: block.chave_publica
  };
  if (block.constituicao != null) body.constituicao = block.constituicao;
  return canonicalize(body, { integersOnly: true });
}
function blockHash(block) {
  const signed = JSON.parse(signedBlockText(block));
  return sha256HexOf(canonicalize({ ...signed, assinatura: block.assinatura }, { integersOnly: true }));
}
function merkleRootOf(events) {
  return orderedMerkleRoot(events.map(eventRecord));
}
function rotationTarget(event, currentKey) {
  if (event.tipo !== "key_rotation") return null;
  let content;
  try {
    content = JSON.parse(event.conteudo);
  } catch {
    return null;
  }
  if (content.oldPublicKey !== currentKey || typeof content.newPublicKey !== "string" || typeof content.signatureByOldKey !== "string") {
    return null;
  }
  const statement = rotationStatement(currentKey, content.newPublicKey);
  return verifySignature(currentKey, statement, content.signatureByOldKey) ? content.newPublicKey : null;
}
function rotationStatement(oldPublicKey, newPublicKey) {
  return canonicalize({ acao: "key_rotation", de: oldPublicKey, para: newPublicKey });
}
function verifyChain(blocks, events, options = {}) {
  const sortedBlocks = [...blocks].sort((a, b) => a.n - b.n);
  const bySeq = /* @__PURE__ */ new Map();
  for (const event of events) {
    if (bySeq.has(event.seq)) return { ok: false, failure: { kind: "event", seq: event.seq, reason: "sequence number repeated" } };
    bySeq.set(event.seq, event);
  }
  let prevHash = ZERO_HASH;
  let prevAte = 0;
  let key = null;
  let environment = null;
  for (let index = 0; index < sortedBlocks.length; index += 1) {
    const block = sortedBlocks[index];
    if (block.n !== index) return { ok: false, failure: { kind: "block", n: index, reason: "block missing" } };
    if (index === 0) {
      if (block.prev !== ZERO_HASH || block.de !== 0 || block.ate !== 0 || !block.constituicao) {
        return { ok: false, failure: { kind: "block", n: 0, reason: "not a genesis block" } };
      }
      if (options.expectedEnvironment && block.ambiente !== options.expectedEnvironment) {
        return { ok: false, failure: { kind: "block", n: 0, reason: "genesis belongs to another environment" } };
      }
      if (options.expectedGenesisKey && block.chave_publica !== options.expectedGenesisKey) {
        return { ok: false, failure: { kind: "block", n: 0, reason: "genesis signed by another key" } };
      }
      key = block.chave_publica;
      environment = block.ambiente;
    } else {
      if (block.ambiente !== environment) return { ok: false, failure: { kind: "block", n: block.n, reason: "environment changed" } };
      if (block.de !== prevAte + 1 || block.ate < block.de) {
        return { ok: false, failure: { kind: "block", n: block.n, reason: "sequence range does not follow" } };
      }
    }
    if (block.prev !== prevHash) return { ok: false, failure: { kind: "block", n: block.n, reason: "previous hash does not match" } };
    if (block.chave_publica !== key) return { ok: false, failure: { kind: "block", n: block.n, reason: "signed by a key that is not the current key" } };
    if (!verifySignature(block.chave_publica, signedBlockText(block), block.assinatura)) {
      return { ok: false, failure: { kind: "block", n: block.n, reason: "signature does not verify" } };
    }
    const recomputed = blockHash(block);
    if (recomputed !== block.hash) return { ok: false, failure: { kind: "block", n: block.n, reason: "stored block hash does not match" } };
    const inBlock = [];
    if (index > 0) {
      for (let seq = block.de; seq <= block.ate; seq += 1) {
        const event = bySeq.get(seq);
        if (!event) return { ok: false, failure: { kind: "event", seq, reason: "event missing" } };
        let canonical;
        try {
          canonical = canonicalize(JSON.parse(event.conteudo), { integersOnly: true });
        } catch {
          return { ok: false, failure: { kind: "event", seq, reason: "content is not canonical JSON" } };
        }
        if (canonical !== event.conteudo || sha256HexOf(event.conteudo) !== event.hash) {
          return { ok: false, failure: { kind: "event", seq, reason: "content does not match its hash" } };
        }
        inBlock.push(event);
      }
    }
    if (merkleRootOf(inBlock) !== block.raiz) {
      return { ok: false, failure: { kind: "block", n: block.n, reason: "Merkle root does not match the events" } };
    }
    let nextKey = key;
    for (const event of inBlock) nextKey = rotationTarget(event, nextKey) ?? nextKey;
    key = nextKey;
    prevHash = recomputed;
    prevAte = index === 0 ? 0 : block.ate;
  }
  for (const seq of bySeq.keys()) {
    if (seq > prevAte) return { ok: false, failure: { kind: "event", seq, reason: "numbered event outside every block" } };
  }
  return { ok: true, blocks: sortedBlocks.length, events: prevAte, lastHash: sortedBlocks.length ? prevHash : null, publicKey: key };
}

// lib/iso-week.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
var SUBMISSION_WEEK_SHIFT_MS = 48 * 60 * 60 * 1e3;
var SEASON_ONE_WEEK1_START_MS = Date.UTC(2027, 0, 1);
var SEASON_ONE_WEEK1_SUBMISSION_END_MS = Date.UTC(2027, 0, 8, 23, 59, 59, 999);
var SEASON_ONE_WEEK1_JUDGING_END_MS = Date.UTC(2027, 0, 10, 23, 59, 59, 999);
function isoWeekStart(isoYear, week) {
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Weekday = jan4.getUTCDay() || 7;
  const week1Monday = jan4.getTime() - (jan4Weekday - 1) * DAY_MS;
  return new Date(week1Monday + (week - 1) * 7 * DAY_MS);
}
function judgingClose(isoYear, week) {
  if (isoYear === 2027 && week === 1) return new Date(SEASON_ONE_WEEK1_JUDGING_END_MS);
  return new Date(isoWeekStart(isoYear, week).getTime() + 7 * DAY_MS - 1);
}
function judgingHasClosed(isoYear, week, now) {
  return now.getTime() > judgingClose(isoYear, week).getTime();
}

// lib/median.ts
var COLLEGES = ["LEGENDS", "PROFESSIONALS", "CHAMBER", "RANKED", "PUBLIC"];
var TIE_DROP = ["PUBLIC", "RANKED", "CHAMBER", "PROFESSIONALS"];
function ordinalMedian(places) {
  if (places.length === 0) return null;
  if (places.some((place) => !Number.isInteger(place) || place < 1)) {
    throw new Error("places must be positive integers");
  }
  const sorted = [...places].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
function collegeSeat(_college, ballots) {
  return ordinalMedian(ballots);
}
function medianCollegePlace(ballots) {
  const seen = /* @__PURE__ */ new Set();
  for (const ballot of ballots) {
    if (seen.has(ballot.college)) throw new Error("one ballot per college");
    seen.add(ballot.college);
  }
  return ordinalMedian(ballots.flatMap((ballot) => ballot.place == null ? [] : [ballot.place]));
}
function resultantPlace(seats, drop) {
  return ordinalMedian(seats.flatMap((seat) => seat.place == null || drop.has(seat.college) ? [] : [seat.place]));
}
function compareRankedWaves(a, b) {
  const drop = /* @__PURE__ */ new Set();
  const steps = [null, ...TIE_DROP];
  for (const college of steps) {
    if (college) drop.add(college);
    const left = resultantPlace(a.seats, drop);
    const right = resultantPlace(b.seats, drop);
    if (left == null && right == null) continue;
    if (left == null) return 1;
    if (right == null) return -1;
    if (left !== right) return left - right;
  }
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// lib/receipt.ts
function quorumCount(judges) {
  const ids = /* @__PURE__ */ new Set();
  for (const judge of judges) {
    if (!judge.userId || judge.own || judge.voided) continue;
    ids.add(judge.userId);
  }
  return ids.size;
}

// lib/tribunal.ts
function collegeVerdictsFromBallots(ballots) {
  return COLLEGES.map((college) => {
    const places = ballots.filter((ballot) => ballot.college === college).map((ballot) => ballot.place);
    return { college, place: collegeSeat(college, places), ballots: places.length };
  });
}
function finalPlaceFromCollegeVerdicts(verdicts) {
  return medianCollegePlace(verdicts);
}
function verdictInsertionOrder(waves) {
  const bestFirst = [...waves].sort(
    (a, b) => compareRankedWaves(
      { id: a.id, createdAt: a.createdAt, seats: a.seats },
      { id: b.id, createdAt: b.createdAt, seats: b.seats }
    )
  );
  return bestFirst.reverse();
}

// lib/public-log/aggregation.ts
var AGGREGATION_VERSION = "gsr-aggregation/1";
function contestKeyOf(contest) {
  return `${contest.theme}:${contest.category}:${contest.sex}`;
}
function assertInteger(value, what) {
  if (!Number.isSafeInteger(value)) throw new Error(`${what} must be an integer`);
}
function decideWaves(input) {
  assertInteger(input.asOfMs, "asOfMs");
  assertInteger(input.quorum, "quorum");
  const asOf = new Date(input.asOfMs);
  return input.waves.map((wave2) => {
    if (!judgingHasClosed(wave2.isoYear, wave2.isoWeek, asOf)) return { id: wave2.id, outcome: "not_closed", place: null, verdicts: [] };
    if (wave2.dutyHeld) return { id: wave2.id, outcome: "held_duty", place: null, verdicts: [] };
    for (const ballot of wave2.ballots) assertInteger(ballot.place, "place");
    const verdicts = collegeVerdictsFromBallots(wave2.ballots.map((ballot) => ({ college: ballot.college, place: ballot.place })));
    const place = finalPlaceFromCollegeVerdicts(verdicts);
    if (place == null) return { id: wave2.id, outcome: "held_no_place", place: null, verdicts };
    const judges = wave2.ballots.map((ballot) => ({ userId: ballot.judge }));
    if (quorumCount(judges) < input.quorum) return { id: wave2.id, outcome: "held_quorum", place, verdicts };
    return { id: wave2.id, outcome: "ready", place, verdicts };
  });
}
function insertionOrder(ready) {
  return verdictInsertionOrder(
    ready.map((wave2) => ({
      id: wave2.id,
      place: wave2.place,
      createdAt: wave2.submittedAtMs,
      seats: wave2.verdicts.map((verdict) => ({ college: verdict.college, place: verdict.place }))
    }))
  );
}
function byString(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function insertAtPlace(board, entry, requested) {
  const place = Math.min(Math.max(requested, 1), board.length + 1);
  const next = board.map((row) => row.place >= place ? { entry: row.entry, place: row.place + 1 } : { ...row });
  next.push({ entry, place });
  return next.sort((a, b) => a.place - b.place || byString(a.entry, b.entry));
}
function aggregate(input) {
  const decisions = decideWaves(input);
  const waves = new Map(input.waves.map((wave2) => [wave2.id, wave2]));
  const groups = /* @__PURE__ */ new Map();
  const held = [];
  for (const decision of decisions) {
    if (decision.outcome === "not_closed") continue;
    if (decision.outcome !== "ready") {
      held.push({ entry: decision.id, reason: decision.outcome });
      continue;
    }
    const wave2 = waves.get(decision.id);
    const key = contestKeyOf(wave2.contest);
    const list = groups.get(key) ?? [];
    list.push({ id: wave2.id, place: decision.place, submittedAtMs: wave2.submittedAtMs, verdicts: decision.verdicts });
    groups.set(key, list);
  }
  const boardsAfter = {};
  const placed = [];
  for (const key of [...groups.keys()].sort(byString)) {
    const ready = groups.get(key);
    const order = insertionOrder(ready);
    let board = [...input.boardsBefore[key] ?? []].sort((a, b) => a.place - b.place || byString(a.entry, b.entry));
    for (const wave2 of order) board = insertAtPlace(board, wave2.id, wave2.place);
    boardsAfter[key] = board;
    for (const wave2 of order) {
      const source = ready.find((item) => item.id === wave2.id);
      placed.push({ entry: wave2.id, contest: key, place: wave2.place, verdicts: source.verdicts });
    }
  }
  held.sort((a, b) => byString(a.entry, b.entry));
  return { version: AGGREGATION_VERSION, boardsAfter, placed, held };
}
function canonicalOutput(output) {
  return canonicalize(output, { integersOnly: true });
}

// lib/public-log/ballot-events.ts
import { createHash as createHash3, randomBytes } from "node:crypto";
function commitmentOf(ballotText, saltHex) {
  return createHash3("sha256").update(Buffer.from(ballotText, "utf8")).update(Buffer.from(saltHex, "hex")).digest("hex");
}

// lib/category.ts
var CATEGORY_LABEL = {
  OPEN: "Open",
  MASTERS_40: "Masters 40+",
  MASTERS_50: "Grandmasters 50+",
  MASTERS_60: "Kahuna 60+",
  U18: "Sub-18",
  U15: "Sub-15",
  JUNIOR: "Junior (retired)"
};
var CATEGORY_LABEL_PT = {
  ...CATEGORY_LABEL,
  U18: "sub-18",
  U15: "sub-15"
};

// lib/min-age.ts
var UNDERAGE_AT_13 = "You must be 13 or older to create an account.";
var UNDERAGE_AT_18 = "You must be 18 or older to create an account.";
function underageMessage(minAge) {
  return minAge === 18 ? UNDERAGE_AT_18 : UNDERAGE_AT_13;
}

// lib/age.ts
var UNDERAGE_MESSAGE = underageMessage(13);

// lib/public-log/openings.ts
function judgeKeyOf(opening) {
  return opening.judge;
}
function roundKeyOf(round) {
  return `${round.isoYear}:${round.isoWeek}:${round.contest.theme}:${round.contest.category}:${round.contest.sex}`;
}
function ballotsFromOpenings(openings, entries, excluded) {
  const latest = /* @__PURE__ */ new Map();
  for (const opening of openings) latest.set(`${judgeKeyOf(opening)}|${roundKeyOf(opening.round)}`, opening);
  const skip = new Set(excluded.map((row) => `${row.judge}|${row.entry}`));
  const byEntry = /* @__PURE__ */ new Map();
  for (const opening of latest.values()) {
    const judge = judgeKeyOf(opening);
    for (const item of JSON.parse(opening.ballot).items) {
      if (!entries.has(item.entry) || skip.has(`${judge}|${item.entry}`)) continue;
      const list = byEntry.get(item.entry) ?? [];
      list.push({ judge, college: item.college, place: item.place });
      byEntry.set(item.entry, list);
    }
  }
  for (const list of byEntry.values()) list.sort((a, b) => a.judge < b.judge ? -1 : a.judge > b.judge ? 1 : 0);
  return byEntry;
}

// lib/public-log/from-log.ts
var LogReplayError = class extends Error {
};
function wave(entry, meta, dutyHeld) {
  return {
    id: entry,
    contest: meta.contest,
    submittedAtMs: meta.submittedAtMs,
    isoYear: meta.round.isoYear,
    isoWeek: meta.round.isoWeek,
    dutyHeld,
    ballots: []
  };
}
function resultIndex(rows, runId) {
  const found = rows.flatMap(
    (row, index) => row.tipo === "result" && JSON.parse(row.conteudo).run.id === runId ? [index] : []
  );
  if (found.length !== 1) throw new LogReplayError(`expected one result for run ${runId}, found ${found.length}`);
  return found[0];
}
function resultOfRun(rows, runId) {
  return JSON.parse(rows[resultIndex(rows, runId)].conteudo);
}
function inputFromLog(rows, runId) {
  const at = resultIndex(rows, runId);
  const result = JSON.parse(rows[at].conteudo);
  const before = rows.slice(0, at);
  const openings = before.filter((row) => row.tipo === "ballot_opening").map((row) => JSON.parse(row.conteudo));
  const waves = before.filter((row) => row.tipo === "judging_duty_fulfilled").map((row) => JSON.parse(row.conteudo)).filter((content) => content.run === runId).map((content) => wave(content.entry, content.wave, false));
  for (const held of result.dutyHeld) waves.push(wave(held.entry, held.wave, true));
  const ready = new Set(waves.filter((item) => !item.dutyHeld).map((item) => item.id));
  const byEntry = ballotsFromOpenings(openings, ready, result.excluded ?? []);
  for (const item of waves) item.ballots = item.dutyHeld ? [] : byEntry.get(item.id) ?? [];
  return { asOfMs: result.asOfMs, quorum: result.quorum, waves, boardsBefore: result.boardsBefore };
}
function replayRun(rows, runId) {
  const published = canonicalOutput(resultOfRun(rows, runId).output);
  const recomputed = canonicalOutput(aggregate(inputFromLog(rows, runId)));
  return { published, recomputed, match: published === recomputed };
}
function checkOpenings(rows) {
  const commitments = /* @__PURE__ */ new Map();
  const replaced = /* @__PURE__ */ new Set();
  for (const [index, row] of rows.entries()) {
    if (row.tipo === "ballot_commitment") {
      const content = JSON.parse(row.conteudo);
      commitments.set(content.commitment, { index, round: JSON.stringify(content.round) });
      if (content.replaces) replaced.add(content.replaces);
    }
  }
  for (const [index, row] of rows.entries()) {
    if (row.tipo !== "ballot_opening") continue;
    const opening = JSON.parse(row.conteudo);
    if (commitmentOf(opening.ballot, opening.salt) !== opening.commitment) return { index, reason: "opened ballot does not match its commitment" };
    const logged = commitments.get(opening.commitment);
    if (!logged || logged.index > index) return { index, reason: "opened ballot was never committed before the opening" };
    if (logged.round !== JSON.stringify(opening.round)) return { index, reason: "opened ballot belongs to another round" };
    if (replaced.has(opening.commitment)) return { index, reason: "opened ballot is not the final version" };
  }
  return null;
}

// lib/public-log/anchor-data.ts
function parseAnchorData(data) {
  if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) return null;
  const text = Buffer.from(data.slice(2), "hex").toString("utf8");
  const match = /^GSR1:(0|[1-9][0-9]*):([0-9a-f]{64})$/.exec(text);
  return match ? { blockN: Number(match[1]), blockHash: match[2] } : null;
}

// scripts/public-log-verify.ts
function rpcTxReader(url) {
  return async (txHash) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionByHash", params: [txHash] })
    });
    const body = await response.json();
    return body.result ?? null;
  };
}
async function checkLog(file, options = {}) {
  const lines = [];
  const fail = (where, reason) => ({ ok: false, where, reason, lines });
  if (file.format !== "gsr-log/1") return fail("file", "unknown format");
  const chain = verifyChain(file.blocks, file.events, { expectedEnvironment: options.environment ?? file.environment });
  if (!chain.ok) {
    return fail(chain.failure.kind === "event" ? `event seq ${chain.failure.seq}` : `block ${chain.failure.n}`, chain.failure.reason);
  }
  lines.push(`chain: ${chain.blocks} blocks, ${chain.events} events, signatures and Merkle roots hold`);
  const rows = [...file.events].sort((a, b) => a.seq - b.seq).map((event) => ({ tipo: event.tipo, conteudo: event.conteudo }));
  const seqOf = [...file.events].sort((a, b) => a.seq - b.seq).map((event) => event.seq);
  const opening = checkOpenings(rows);
  if (opening) return fail(`event seq ${seqOf[opening.index]}`, opening.reason);
  const openings = rows.filter((row) => row.tipo === "ballot_opening").length;
  lines.push(`ballots: ${openings} opened, each matches its commitment and is the final version`);
  let results = 0;
  for (const [index, row] of rows.entries()) {
    if (row.tipo !== "result") continue;
    const runId = JSON.parse(row.conteudo).run.id;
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
function blockHashOf(file, n) {
  return file.blocks.find((block) => block.n === n)?.hash;
}
async function main(argv) {
  const args = argv.slice(2);
  const path = args.find((arg, index) => !arg.startsWith("--") && !["--env", "--rpc"].includes(args[index - 1] ?? ""));
  const flag = (name) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : void 0;
  };
  if (!path) {
    console.log("usage: node gsr-verify.mjs gsr-log.json [--env staging|production] [--rpc URL]");
    process.exit(2);
  }
  let file;
  try {
    file = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.log(`FAIL
file: not valid JSON (${error instanceof Error ? error.message : "unreadable"})`);
    process.exit(1);
  }
  const rpc = flag("--rpc");
  let report;
  try {
    report = await checkLog(file, { environment: flag("--env"), readTx: rpc ? rpcTxReader(rpc) : void 0 });
  } catch (error) {
    report = { ok: false, where: "file", reason: error instanceof Error ? error.message : "malformed", lines: [] };
  }
  for (const line of report.lines) console.log(line);
  if (report.ok) {
    console.log("OK");
    process.exit(0);
  }
  console.log(`FAIL
${report.where}: ${report.reason}`);
  process.exit(1);
}
if (process.argv[1] && /gsr-verify\.mjs$|public-log-verify\.ts$/.test(process.argv[1])) void main(process.argv);
export {
  checkLog,
  rpcTxReader
};
