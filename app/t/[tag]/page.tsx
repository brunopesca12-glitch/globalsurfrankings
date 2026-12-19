import { notFound, redirect } from "next/navigation";
import { normalizeHashtag } from "@/lib/leaderboard";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";

export default async function LegacyHashtagRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ category?: string; sex?: string }>;
}) {
  const { tag } = await params;
  const query = await searchParams;
  const normalized = normalizeHashtag(decodeURIComponent(tag));
  if (!normalized || !isPublicSubrankingTag(normalized)) notFound();
  const next = new URLSearchParams();
  if (query.category) next.set("category", query.category);
  if (query.sex) next.set("sex", query.sex);
  const suffix = next.toString();
  redirect(`/hashboards/${tag}${suffix ? `?${suffix}` : ""}`);
}
