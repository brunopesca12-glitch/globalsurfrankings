import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";

type RegistrationResponseJSON = Parameters<typeof verifyRegistrationResponse>[0]["response"];
type AuthenticationResponseJSON = Parameters<typeof verifyAuthenticationResponse>[0]["response"];
import { isoBase64URL } from "@simplewebauthn/server/helpers";

export const PASSKEY_RP_NAME = "Global Surf Rankings";

export function passkeyRpId(host: string | null | undefined): string {
  const raw = (host ?? "localhost").split(":")[0]?.trim().toLowerCase() || "localhost";
  if (raw === "127.0.0.1") return "localhost";
  return raw;
}

export function passkeyOrigin(proto: string | null | undefined, host: string | null | undefined): string {
  const scheme = proto === "http" ? "http" : "https";
  const hostname = host?.trim() || "localhost";
  return `${scheme}://${hostname}`;
}

export async function registrationOptions(input: {
  rpId: string;
  userId: string;
  userName: string;
  excludeIds: string[];
}) {
  return generateRegistrationOptions({
    rpName: PASSKEY_RP_NAME,
    rpID: input.rpId,
    userName: input.userName,
    userID: input.userId,
    attestationType: "none",
    authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
    excludeCredentials: input.excludeIds.map((id) => ({ id: base64UrlToBytes(id), type: "public-key" as const })),
  });
}

export async function authenticationOptions(input: { rpId: string; allowIds?: string[] }) {
  return generateAuthenticationOptions({
    rpID: input.rpId,
    userVerification: "preferred",
    allowCredentials: input.allowIds?.map((id) => ({ id: base64UrlToBytes(id), type: "public-key" as const })),
  });
}

export async function verifyRegistration(input: {
  response: RegistrationResponseJSON;
  expectedChallenge: string;
  origin: string;
  rpId: string;
}) {
  return verifyRegistrationResponse({
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    expectedOrigin: input.origin,
    expectedRPID: input.rpId,
  });
}

export async function verifyAuthentication(input: {
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  origin: string;
  rpId: string;
  publicKey: Uint8Array;
  counter: number;
  credentialId: string;
}) {
  return verifyAuthenticationResponse({
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    expectedOrigin: input.origin,
    expectedRPID: input.rpId,
    authenticator: {
      credentialID: input.credentialId as unknown as Uint8Array,
      credentialPublicKey: input.publicKey,
      counter: input.counter,
    },
  });
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return isoBase64URL.fromBuffer(bytes);
}

export function base64UrlToBytes(value: string): Uint8Array {
  return isoBase64URL.toBuffer(value);
}
