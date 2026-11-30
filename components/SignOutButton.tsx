"use client";

import { signOut } from "next-auth/react";

export function SignOutButton({
  className = "text-ink/60 hover:text-ink",
  label = "Sign out",
  callbackUrl = "/",
}: {
  className?: string;
  label?: string;
  callbackUrl?: string;
}) {
  return (
    <button className={className} type="button" onClick={() => signOut({ callbackUrl })}>
      {label}
    </button>
  );
}
