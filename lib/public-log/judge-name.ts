/**
 * The name a judge is opened under (ORDEM 12/12 nº 2, Kai 12/12 16:38 item 5): the public profile identifier
 * (athlete slug) when the account has one, otherwise the account's display name. Never empty, never null.
 */
export function judgePublicName(input: { slug: string | null; name: string }): string {
  const slug = input.slug?.trim();
  if (slug) return slug;
  const name = input.name.trim();
  return name || "Judge";
}
