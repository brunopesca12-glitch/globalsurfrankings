import { judgeAccessStartupWarning } from "@/lib/judge-access-policy";

export async function register() {
  const warning = judgeAccessStartupWarning();
  if (warning) console.error(warning);
}
