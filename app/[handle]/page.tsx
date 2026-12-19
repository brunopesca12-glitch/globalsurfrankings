import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { isPublicHandle } from "@/lib/reserved-handles";

/** Short public address: /[handle] opens /athlete/[handle]. Reserved site routes never land here. */
export default async function HandleRedirectPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  if (!isPublicHandle(handle)) notFound();
  const athlete = await prisma.athlete.findUnique({ where: { slug: handle }, select: { slug: true } });
  if (!athlete) notFound();
  redirect(keepPtPath(`/athlete/${encodeURIComponent(athlete.slug)}`, await getLocale()));
}
