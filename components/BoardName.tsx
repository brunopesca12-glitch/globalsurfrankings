import Link from "next/link";

export function BoardName({
  name,
  slug,
  publicProfile,
  className = "hover:text-ocean",
}: {
  name: string;
  slug: string;
  publicProfile: boolean;
  className?: string;
}) {
  if (!publicProfile) return <span>{name}</span>;
  return (
    <Link href={`/athlete/${slug}`} className={className}>
      {name}
    </Link>
  );
}
