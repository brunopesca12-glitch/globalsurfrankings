import type { Metadata } from "next";

export function languageAlternates(path: string): Metadata["alternates"] {
  const en = path;
  const pt = path === "/" ? "/pt" : `/pt${path}`;
  return { languages: { en, "pt-BR": pt, "x-default": en } };
}
