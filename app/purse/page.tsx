import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { payoutsEnabled } from "@/lib/prize";

export const metadata: Metadata = {
  title: "GSR",
  robots: { index: false, follow: false },
};

export default function PursePage() {
  if (!payoutsEnabled()) notFound();
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-serif text-5xl">GSR</h1>
    </div>
  );
}
