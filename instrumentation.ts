export async function register() {
  const { judgeAccessStartupWarning } = await import("@/lib/judge-access-log");
  const warning = judgeAccessStartupWarning();
  if (warning) console.error(warning);
}
