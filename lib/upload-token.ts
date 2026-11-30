import { preseasonGate } from "@/lib/seasons";
import { uploadPathAllowed } from "@/lib/upload-limit";

export type UploadTokenRefusal = "banned" | "suspended" | "type" | "closed";

/** Decides the token before any byte is stored. */
export function uploadTokenRefusal(input: {
  bannedAt: Date | null;
  suspendedAt: Date | null;
  email: string;
  day: string;
  pathname: string;
  env?: NodeJS.ProcessEnv;
}): UploadTokenRefusal | null {
  if (input.bannedAt) return "banned";
  if (input.suspendedAt) return "suspended";
  if (!uploadPathAllowed(input.pathname)) return "type";
  if (preseasonGate(input.day, input.email, input.env) === "closed") return "closed";
  return null;
}
