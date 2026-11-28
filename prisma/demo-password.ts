/**
 * Password for demo accounts created by the seed scripts.
 * There is no default, including in production.
 * Demo credentials are provided privately; never commit passwords.
 */
export function readSeedDemoPassword(): string {
  const password = process.env.SEED_DEMO_PASSWORD?.trim() ?? "";
  if (!password) {
    throw new Error(
      "SEED_DEMO_PASSWORD is required and has no default, including in production. Demo credentials are provided privately; never commit passwords.",
    );
  }
  if (password.length < 8 || password.length > 72) {
    throw new Error("SEED_DEMO_PASSWORD must be 8 to 72 characters.");
  }
  return password;
}
