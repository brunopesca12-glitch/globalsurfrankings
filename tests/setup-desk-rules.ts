import { TEST_DESK_RULES } from "./fixtures/desk-rules.test-values";

// The suite runs on made-up desk rules, never on GSR's private values (lib/desk-rules.ts).
process.env.GSR_DESK_RULES = JSON.stringify(TEST_DESK_RULES);
