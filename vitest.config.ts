import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Database files share one Postgres. Vitest 3.2's `fileParallelism` is a root
 * option and would also serialize the tests that never touch the database.
 * `poolOptions.forks.singleFork` is the project-scoped equivalent: these files
 * run one after another, and the rest keep the default parallel pool.
 */
const databaseTests = [
  "tests/ballot-reversal.test.ts",
  "tests/envelope-auto-db.test.ts",
  "tests/guardian-accept-form.test.ts",
  "tests/judge-access-db.test.ts",
  "tests/judge-flow.test.ts",
  "tests/judge-seal.test.ts",
  "tests/judge-empty-queue.test.ts",
  "tests/judge-queue-concurrency.test.ts",
  "tests/judge-queue-minor-consent.test.ts",
  "tests/judge-welcome-no-block-db.test.ts",
  "tests/place-cap-db.test.ts",
  "tests/ranking-clips-db.test.ts",
  "tests/ranking-preseason-flag-db.test.ts",
  "tests/public-log-append-db.test.ts",
  "tests/public-log-ballot-db.test.ts",
  "tests/julgamento-v3-log-db.test.ts",
  "tests/gd107-self-compare-db.test.ts",
  "tests/public-log-chain-db.test.ts",
  "tests/public-log-verdict-db.test.ts",
  "tests/public-log-file-hash-db.test.ts",
  "tests/public-log-verifier-db.test.ts",
  "tests/public-log-alerts-db.test.ts",
  "tests/public-log-rehearsal-db.test.ts",
  "tests/subranking-removal-db.test.ts",
  "tests/receipt-encrypted-minor-db.test.ts",
  "tests/guardian-flow-closed.test.ts",
  "tests/minor-judge-opening-db.test.ts",
  "tests/my-waves-db.test.ts",
  "tests/login-no-draw-db.test.ts",
  "tests/open-week-queue.test.ts",
  "tests/encrypted-minor-reads-db.test.ts",
  "tests/dob-write-db.test.ts",
];

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      "server-only": path.resolve(__dirname, "tests/empty-module.ts"),
    },
  },
  test: {
    // Made-up desk rules for every test file (lib/desk-rules.ts; GSR's values are private).
    setupFiles: ["tests/setup-desk-rules.ts"],
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          exclude: databaseTests,
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          environment: "node",
          include: databaseTests,
          poolOptions: {
            forks: { singleFork: true },
          },
        },
      },
    ],
  },
});
