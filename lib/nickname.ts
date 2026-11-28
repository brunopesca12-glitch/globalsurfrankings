/** A minor's public name is one word, or one word and a single initial. */
export function minorNickname(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > 40) return null;
  const parts = trimmed.split(" ");
  if (parts.length > 2) return null;
  if (!/^[\p{L}][\p{L}'-]{1,30}$/u.test(parts[0] ?? "")) return null;
  if (parts.length === 2) {
    const initial = (parts[1] ?? "").replace(/\.$/, "");
    if (!/^[\p{L}]$/u.test(initial)) return null;
    return `${parts[0]} ${initial}.`;
  }
  return parts[0] ?? null;
}

export const NICKNAME_MESSAGE =
  "Use a nickname: one name, or a name and a single initial. Not a full legal name.";
