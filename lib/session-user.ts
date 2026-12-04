/**
 * A JWT survives `eraseAccount` because the session is not a database row.
 * Auth.js drops the session when this returns null, and the pages then send
 * the browser to sign-in. A missing user is never an operator account.
 */
export async function jwtIfUserExists<T extends { sub?: string | null }>(
  token: T | null,
  userExists: (userId: string) => Promise<boolean>,
): Promise<T | null> {
  if (!token?.sub) return token;
  try {
    if (!(await userExists(token.sub))) return null;
  } catch {
    return token;
  }
  return token;
}

/** Sign-in just loaded the user. Later reads must fail once that row is gone. */
export async function rejectDeletedUserToken<T extends { sub?: string | null }>(
  token: T | null,
  trigger: "signIn" | "signUp" | "update" | undefined,
  userExists: (userId: string) => Promise<boolean>,
): Promise<T | null> {
  if (!token) return null;
  if (trigger === "signIn" || trigger === "signUp") return token;
  return jwtIfUserExists(token, userExists);
}
