"use client";

import { useId, useState } from "react";
import { createSubRanking, type CreateSubRankingResult } from "@/app/actions/subranking-picks";
import { DraftTag } from "@/components/DraftTag";
import { createCopy, planSubRankingCreate, type CreatePlan } from "@/lib/subranking-create";

type Review = { plan: Extract<CreatePlan, { kind: "exists" | "new" }>; raw: string };

/**
 * "Create a sub-ranking" (Bruno 10/12 11:01–11:12). Typing a name first compares it with the existing ones:
 * the same name (case, accents and '#' ignored) offers to join the existing one; a similar name is a suggestion
 * next to the create button and never blocks it. A name with no near match is created straight away.
 */
export function CreateSubranking({
  locale,
  allTags,
  signedIn,
  onDone,
}: {
  locale: "en" | "pt";
  allTags: string[];
  signedIn: boolean;
  onDone: (result: Extract<CreateSubRankingResult, { ok: true }>) => void;
}) {
  const t = createCopy(locale);
  const id = useId();
  const [value, setValue] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(name: string) {
    if (busy) return;
    if (!signedIn) {
      setMessage({ tone: "error", text: t.errors.signIn });
      return;
    }
    setBusy(true);
    try {
      const result = await createSubRanking(name);
      if (!result.ok) {
        setMessage({ tone: "error", text: t.errors[result.error] });
        return;
      }
      setMessage({ tone: "ok", text: result.created ? t.created(result.tag) : t.joined(result.tag) });
      setReview(null);
      setValue("");
      onDone(result);
    } catch {
      setMessage({ tone: "error", text: t.errors.failed });
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    setMessage(null);
    const plan = planSubRankingCreate(allTags, value);
    if (plan.kind === "invalid") {
      setReview(null);
      setMessage({ tone: "error", text: t.errors[plan.reason] });
      return;
    }
    if (plan.kind === "exists" || plan.similar.length > 0) {
      setReview({ plan, raw: value });
      return;
    }
    void run(value);
  }

  return (
    <section data-testid="subranking-create" aria-labelledby={`${id}-h`} className="max-w-xl space-y-2 border-t border-[#d9dde0] pt-4">
      <h2 id={`${id}-h`} className="flex items-center gap-2 font-serif text-2xl">
        {t.heading}
        <DraftTag locale={locale} />
      </h2>
      <p className="text-[13px] text-[#59636a]">{t.hint}</p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor={`${id}-name`} className="sr-only">
          {t.label}
        </label>
        <input
          id={`${id}-name`}
          data-testid="subranking-create-input"
          type="text"
          autoComplete="off"
          value={value}
          placeholder={t.placeholder}
          onChange={(event) => {
            setValue(event.target.value);
            setReview(null);
            setMessage(null);
          }}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-[#d9dde0] bg-white px-3 text-sm"
        />
        <button
          type="submit"
          data-testid="subranking-create-submit"
          disabled={busy}
          className="inline-flex min-h-11 items-center rounded-lg bg-[#c8ff3d] px-4 text-[15px] font-bold text-[#0b0d0e] disabled:opacity-60"
        >
          {t.submit}
        </button>
      </form>

      {review ? (
        <div data-testid="subranking-create-review" className="space-y-2 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-3 text-sm">
          {review.plan.kind === "exists" ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="subranking-create-exists">
              <span>{t.existsLead(review.plan.tag)}</span>
              <button
                type="button"
                data-testid={`subranking-join-${review.plan.tag}`}
                disabled={busy}
                onClick={() => void run(review.plan.kind === "exists" ? review.plan.tag : review.raw)}
                className="inline-flex min-h-11 items-center rounded-lg bg-[#c8ff3d] px-4 font-bold text-[#0b0d0e] disabled:opacity-60"
              >
                {t.join(review.plan.tag)}
              </button>
            </div>
          ) : (
            <>
              <p>{t.similarLead}</p>
              <ul className="flex flex-wrap gap-2" data-testid="subranking-create-similar">
                {review.plan.similar.map((tag) => (
                  <li key={tag}>
                    <button
                      type="button"
                      data-testid={`subranking-join-${tag}`}
                      disabled={busy}
                      onClick={() => void run(tag)}
                      className="inline-flex min-h-11 items-center rounded-md border border-[#d9dde0] bg-white px-3 hover:border-[#0b0d0e] disabled:opacity-60"
                    >
                      {t.join(tag)}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                data-testid="subranking-create-anyway"
                disabled={busy}
                onClick={() => void run(review.raw)}
                className="inline-flex min-h-11 items-center rounded-lg bg-[#c8ff3d] px-4 font-bold text-[#0b0d0e] disabled:opacity-60"
              >
                {t.createAnyway(review.plan.tag)}
              </button>
            </>
          )}
        </div>
      ) : null}

      {message ? (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          data-testid={message.tone === "error" ? "subranking-create-error" : "subranking-create-done"}
          className={`text-sm ${message.tone === "error" ? "text-[#9a3412]" : "text-[#3f6b00]"}`}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
