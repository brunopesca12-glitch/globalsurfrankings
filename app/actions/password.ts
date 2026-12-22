"use server";

/** Password reset is gone. The platform keeps no password. */
export async function requestPasswordReset(
  _prev?: { error: string | null; notice?: string | null },
  _formData?: FormData,
): Promise<{ error: string | null; notice: string | null }> {
  return { error: "Password reset is no longer available.", notice: null };
}

export async function resetPassword(
  _prev?: { error: string | null; notice?: string | null },
  _formData?: FormData,
): Promise<{ error: string | null; notice: string | null }> {
  return { error: "Password reset is no longer available.", notice: null };
}
