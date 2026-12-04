import type { Metadata } from "next";

/** Share-card text that repeats the page's own meta description instead of the site-wide line. */
export function shareText(title: string, description: string, pt = false): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      title,
      description,
      siteName: "Global Surf Rankings",
      locale: pt ? "pt_BR" : "en_US",
      type: "website",
    },
    twitter: { card: "summary", title, description },
  };
}
