import type { Metadata } from "next";
import { Anton, Inter } from "next/font/google";
import { headers } from "next/headers";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ActiveLocale } from "@/components/LocaleSwitch";
import { RouteChrome } from "@/components/RouteChrome";
import { siteGateResponse } from "@/lib/site-gate";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" });

const EN_DESCRIPTION = "The best wave wins. An independent surf circuit. Entry is free. Rankings are season points.";

export async function generateMetadata(): Promise<Metadata> {
  const description = EN_DESCRIPTION;
  return {
    metadataBase: new URL("https://gsr.surf"),
    title: {
      default: "GSR™ — Global Surf Rankings™",
      template: "%s · GSR™",
    },
    description,
    openGraph: {
      title: "GSR™ — Global Surf Rankings™",
      description,
      url: "https://gsr.surf",
      siteName: "Global Surf Rankings",
      locale: "en_US",
      type: "website",
    },
    twitter: { card: "summary", title: "GSR™ — Global Surf Rankings™", description },
  };
}

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers();
  if (siteGateResponse(headerList.get("authorization"))) {
    return (
      <html lang="en">
        <body>Authentication required.</body>
      </html>
    );
  }
  const lang = "en";
  return (
    <html lang={lang}>
      <body className={`${inter.variable} ${anton.variable} min-h-screen font-sans antialiased`}>
        <ActiveLocale locale="en">
          <RouteChrome header={<Header />} footer={<Footer />}>
            {children}
          </RouteChrome>
        </ActiveLocale>
      </body>
    </html>
  );
}
