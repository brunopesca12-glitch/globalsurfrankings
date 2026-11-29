/** @returns {"skip" | "skip-placeholder" | "refuse" | "migrate"} */
export function previewMigratePlan(databaseUrl, previewUrl) {
  if (!previewUrl) return "skip";
  if (previewUrl === databaseUrl) return "refuse";
  let hostname = "";
  try {
    hostname = new URL(previewUrl).hostname;
  } catch {
    return "refuse";
  }
  if (hostname === "database.invalid") return "skip-placeholder";
  return "migrate";
}
