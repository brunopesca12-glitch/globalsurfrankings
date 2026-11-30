import { judgeAccessStartupWarning } from "@/lib/judge-access-policy";

/** Production without the judge-access secret reports unavailable. Preview stays healthy. */
export function GET() {
  const warning = judgeAccessStartupWarning();
  if (warning) {
    console.error(warning);
    return Response.json({ ok: false, judgeAccess: "unavailable" }, { status: 503 });
  }
  return Response.json({ ok: true });
}
