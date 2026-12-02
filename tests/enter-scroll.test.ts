import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("enter page after sign-up", () => {
  it("resets a preserved scroll offset when the entry form mounts", () => {
    const form = readFileSync("components/Forms.tsx", "utf8");
    const entry = form.slice(form.indexOf("export function EntryForm"));
    const signup = form.slice(form.indexOf("export function RegisterForm"), form.indexOf("export function ProfileForm"));
    expect(entry).toContain("useLayoutEffect");
    expect(entry).toContain('root.style.scrollBehavior = "auto"');
    expect(entry).toContain("root.getClientRects()");
    expect(entry).toContain("window.scrollTo(0, 0)");
    expect(entry.indexOf("useLayoutEffect")).toBeLessThan(entry.indexOf("async function handleSubmit"));
    expect(signup).not.toContain("window.scrollTo(0, 0)");
  });
});
