/** English sentence returned by `register` when the email is already in use. */
export const EMAIL_TAKEN = "An account with that email already exists.";

/** Fields the sign-up form keeps after a refusal. The password is never one of them. */
export type SignupFieldValues = {
  displayName: string;
  email: string;
  birthDate: string;
  sex: "M" | "W" | "";
  country: string;
  guardianEmail: string;
};

export function signupFieldValues(formData: FormData): SignupFieldValues {
  const sex = formData.get("sex");
  return {
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
    sex: sex === "M" || sex === "W" ? sex : "",
    country: String(formData.get("country") ?? "").trim().toUpperCase(),
    guardianEmail: String(formData.get("guardianEmail") ?? ""),
  };
}
