#!/usr/bin/env node
/**
 * Scan git history for published secrets. Prints only the kind and the commit, never the secret value.
 */
import { spawnSync } from "node:child_process";

const patterns = [
  { kind: "aws-access-key", re: /AKIA[0-9A-Z]{16}/ },
  { kind: "private-key-block", re: /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/ },
  { kind: "github-token", re: /gh[pousr]_[A-Za-z0-9]{20,}/ },
  { kind: "slack-token", re: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { kind: "stripe-live", re: /sk_live_[A-Za-z0-9]{16,}/ },
  { kind: "google-api-key", re: /AIza[0-9A-Za-z_-]{20,}/ },
];

const log = spawnSync("git", ["log", "--all", "-p", "--pretty=format:COMMIT %H"], {
  encoding: "utf8",
  maxBuffer: 200 * 1024 * 1024,
});
if (log.status !== 0) {
  console.error("git log failed");
  process.exit(1);
}

const findings = [];
let commit = "";
for (const line of log.stdout.split("\n")) {
  if (line.startsWith("COMMIT ")) {
    commit = line.slice(7).trim();
    continue;
  }
  if (!line.startsWith("+") || line.startsWith("+++")) continue;
  for (const pattern of patterns) {
    if (pattern.re.test(line)) findings.push({ kind: pattern.kind, commit });
  }
}

if (findings.length === 0) {
  console.log("No published key patterns found in repository history.");
} else {
  console.log(`Found ${findings.length} published key pattern(s). Values are not printed.`);
  for (const finding of findings) console.log(`${finding.kind} ${finding.commit}`);
}
