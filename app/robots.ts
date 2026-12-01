import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/enter",
        "/my-waves",
        "/pt/my-waves",
        "/profile",
        "/judge",
        "/invite",
        "/guardian",
        "/constitution",
        "/regulamento",
        "/documentos",
        "/purse",
        "/escrow",
      ],
    },
    sitemap: "https://gsr.surf/sitemap.xml",
  };
}
