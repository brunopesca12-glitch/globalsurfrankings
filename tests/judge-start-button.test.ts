import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PendingSubmit } from "@/components/PendingSubmit";
import { copy } from "@/lib/i18n";

describe("intro Start answers the tap", () => {
  it("both welcome buttons show a pending state from their own form", () => {
    const welcome = readFileSync("app/judge/welcome/page.tsx", "utf8");
    expect(welcome).toContain("label={t.start} pendingLabel={t.starting}");
    expect(welcome).toContain("label={t.skip} pendingLabel={t.skip}");
    expect(welcome).not.toContain('type="submit"');
    const button = readFileSync("components/PendingSubmit.tsx", "utf8");
    expect(button).toContain('"use client"');
    expect(button).toContain("useFormStatus()");
    expect(button).toContain("disabled={pending}");
  });

  it("renders the idle label outside a pending submit", () => {
    const html = renderToStaticMarkup(
      createElement(PendingSubmit, { label: "Start", pendingLabel: "Starting…", className: "x" }),
    );
    expect(html).toContain(">Start</button>");
    expect(html).not.toContain("disabled=\"\"");
    expect(html).toContain("aria-busy=\"false\"");
  });

  it("has the pending words in English and Portuguese", () => {
    expect(copy("en").starting).toBe("Starting…");
    expect(copy("pt").starting).toBe("Começando…");
    expect(copy("en").loadingJudge).toBeTruthy();
    expect(copy("pt").loadingJudge).toBeTruthy();
  });
});

describe("welcome draws no ballots", () => {
  it("reads the queue instead of drawing it", () => {
    const welcome = readFileSync("app/judge/welcome/page.tsx", "utf8");
    expect(welcome).not.toContain("ensureWeeklyQueue");
    expect(welcome).toContain("readWeeklyQueue(session.user.id)");
  });
});

describe("judge screens paint a loading state at once", () => {
  it("app/judge/loading.tsx exists and reads no database", () => {
    const loading = readFileSync("app/judge/loading.tsx", "utf8");
    expect(loading).toContain("export default");
    expect(loading).not.toMatch(/prisma|auth\(|ensureWeeklyQueue|readWeeklyQueue/);
  });
});
