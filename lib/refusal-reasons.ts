/** Join every refusal that applies, keeping each existing sentence unchanged. */
export function joinRefusalReasons(reasons: readonly string[]): string {
  const unique: string[] = [];
  for (const reason of reasons) {
    const text = reason.trim();
    if (text && !unique.includes(text)) unique.push(text);
  }
  return unique.join("\n");
}

/** Split a stored refusal back into the sentences the surfer should see. */
export function splitRefusalReasons(error: string | null | undefined): string[] {
  if (!error) return [];
  return error
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
