import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

/**
 * Shown at once while a judge screen renders on the server (no database read here).
 * The judging screens are dynamic and can take seconds; this keeps the tap visibly answered.
 */
export default async function JudgeLoading() {
  const t = copy(await getLocale());
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-5 md:py-10" aria-busy="true" data-testid="judge-loading">
      <p className="text-sm text-ink/60" role="status">
        {t.loadingJudge}
      </p>
      <div className="mt-4 h-[24svh] max-h-56 w-full animate-pulse bg-line/40" />
      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="h-12 animate-pulse bg-line/30" />
        <div className="h-12 animate-pulse bg-line/30" />
        <div className="h-12 animate-pulse bg-line/30" />
      </div>
    </div>
  );
}
