import type { Metadata } from "next";
import { Anton, Inter } from "next/font/google";
import { headers } from "next/headers";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ActiveLocale } from "@/components/LocaleSwitch";
import { siteGateResponse } from "@/lib/site-gate";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" });

const EN_DESCRIPTION = "The best wave wins. An independent surf circuit. Entry is free. Rankings are season points.";
const PT_DESCRIPTION = "A melhor onda vence. Um circuito independente de surfe. A inscrição é gratuita. O ranking são os pontos da temporada.";

export async function generateMetadata(): Promise<Metadata> {
  const pt = (await headers()).get("x-gsr-locale") === "pt";
  const description = pt ? PT_DESCRIPTION : EN_DESCRIPTION;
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
      locale: pt ? "pt_BR" : "en_US",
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
  const pt = headerList.get("x-gsr-locale") === "pt";
  const lang = pt ? "pt-BR" : "en";
  const path = headerList.get("x-gsr-pathname") ?? "";
  const bare = path === "/pt" ? "/" : path.startsWith("/pt/") ? path.slice(3) : path;
  const focus = bare === "/practice" || bare.startsWith("/judge/confirm");
  const athleteCard = /^\/athlete\/[^/]+$/.test(bare);
  const judgeHome = bare === "/judge";
  return (
    <html lang={lang}>
      <body className={`${inter.variable} ${anton.variable} min-h-screen font-sans antialiased${judgeHome ? " gsr-judge-home" : ""}`}>
        <ActiveLocale locale={pt ? "pt" : "en"}>
          {focus ? null : <Header />}
          <main className={focus || athleteCard ? "" : "pb-16 md:pb-0"}>{children}</main>
          {focus || athleteCard ? null : <Footer />}
        </ActiveLocale>
      </body>
    </html>
  );
}
