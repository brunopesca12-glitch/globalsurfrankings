import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/first-admin-passkey",
        "/api/",
        "/enter",
        "/my-waves",
        "/pt/my-waves",
        "/profile",
        "/pt/profile",
        "/judge",
        "/invite",
        "/guardian",
        "/constitution",
        "/pt/constitution",
        "/regulamento",
        "/documentos",
        "/purse",
        "/escrow",
      ],
    },
    sitemap: "https://gsr.surf/sitemap.xml",
  };
}
