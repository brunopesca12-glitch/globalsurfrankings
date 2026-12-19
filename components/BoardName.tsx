import Link from "next/link";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export function BoardName({
  name,
  slug,
  publicProfile,
  locale = "en",
  className = "hover:text-ocean",
}: {
  name: string;
  slug: string;
  publicProfile: boolean;
  locale?: Locale;
  className?: string;
}) {
  if (!publicProfile) return <span>{name}</span>;
  return (
    <Link href={keepPtPath(`/athlete/${slug}`, locale)} className={className}>
      {name}
    </Link>
  );
}
