import type { Metadata } from "next";

export function languageAlternates(path: string): Metadata["alternates"] {
  const en = path;
  return { languages: { en, "x-default": en } };
}
