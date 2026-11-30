import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { payoutsEnabled } from "@/lib/prize";

export async function generateMetadata(): Promise<Metadata> {
  if (!payoutsEnabled()) return { robots: { index: false, follow: false } };
  return { title: "Escrow", robots: { index: false, follow: false } };
}

export default function EscrowPage() {
  if (!payoutsEnabled()) notFound();
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Reserved</p>
      <h1 className="mt-2 font-serif text-5xl">Escrow</h1>
      <p className="mt-8 text-sm">
        <Link href="/ranking" className="text-ocean">
          Season points
        </Link>
      </p>
    </div>
  );
}
