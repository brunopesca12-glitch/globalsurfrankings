import { TEST_DESK_RULES } from "./fixtures/desk-rules.test-values";

// The suite runs on made-up desk rules, never on GSR's private values (lib/desk-rules.ts).
process.env.GSR_DESK_RULES = JSON.stringify(TEST_DESK_RULES);

// CI has no AUTH_SECRET. Tests still encrypt dates of birth. Production fails closed without a secret.
if (!process.env.AUTH_SECRET && !process.env.GSR_DOB_SECRET) {
  process.env.AUTH_SECRET = "vitest-dob-secret";
}
