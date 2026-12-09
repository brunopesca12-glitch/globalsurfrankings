"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  deactivateCollegeInvite,
  generateCollegeInvite,
  revealCollegeInviteLink,
} from "@/app/actions/college-invites";

const button = "min-h-11 border border-line bg-white px-3 text-sm hover:border-ink";

const ERRORS: Record<string, string> = {
  forbidden: "Only an admin can do that.",
  invalid: "Check the email and try again.",
  not_found: "That invite no longer exists.",
  not_open: "That invite is already accepted or deactivated.",
};

/** The link exists in the page only after the admin clicks, and only inside this read-only field. */
function LinkField({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}${path}`;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="invite-link-box">
      <input
        readOnly
        value={url}
        aria-label="Invite link"
        data-testid="invite-link"
        className="min-h-11 w-full max-w-md border border-line bg-white px-2 text-sm sm:w-auto sm:flex-1"
        onFocus={(event) => event.currentTarget.select()}
      />
      <button
        type="button"
        className={button}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

export function GenerateInvite({ college, label }: { college: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [path, setPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-4" data-testid={`generate-${college}`}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email (optional, locks the link to it)"
          aria-label={`Email for the ${label} invite`}
          className="min-h-11 w-full max-w-xs border border-line bg-white px-2 text-sm"
        />
        <button
          type="button"
          className={button}
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const result = await generateCollegeInvite(college, email);
              if (result.ok && result.path) {
                setPath(result.path);
                setEmail("");
                router.refresh();
              } else if (!result.ok) {
                setPath(null);
                setError(ERRORS[result.error] ?? "Could not create the invite.");
              }
            })
          }
        >
          Generate invite
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-stamp">{error}</p> : null}
      {path ? (
        <>
          <p className="mt-2 text-sm text-ink/70">New invite. The link has no expiry. Copy it now.</p>
          <LinkField path={path} />
        </>
      ) : null}
    </div>
  );
}

export function InviteRowActions({ inviteId }: { inviteId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [path, setPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const result = await revealCollegeInviteLink(inviteId);
              if (result.ok && result.path) setPath(result.path);
              else if (!result.ok) setError(ERRORS[result.error] ?? "Could not get the link.");
            })
          }
        >
          Copy link
        </button>
        <button
          type="button"
          className={button}
          disabled={pending}
          onClick={() =>
            start(async () => {
              if (!window.confirm("Deactivate this invite? It stops working now. It is not deleted.")) return;
              setError(null);
              const result = await deactivateCollegeInvite(inviteId);
              if (result.ok) router.refresh();
              else setError(ERRORS[result.error] ?? "Could not deactivate.");
            })
          }
        >
          Deactivate invite
        </button>
      </div>
      {error ? <p className="mt-1 text-sm text-stamp">{error}</p> : null}
      {path ? <LinkField path={path} /> : null}
    </div>
  );
}
