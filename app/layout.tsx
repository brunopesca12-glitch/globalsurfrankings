import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { headers } from "next/headers";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ActiveLocale } from "@/components/LocaleSwitch";
import { siteGateResponse } from "@/lib/site-gate";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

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
  return (
    <html lang={lang}>
      <body className={`${outfit.variable} ${fraunces.variable} min-h-screen font-sans antialiased`}>
        <ActiveLocale locale={pt ? "pt" : "en"}>
          <Header />
          <main className="pb-16 md:pb-0">{children}</main>
          <Footer />
        </ActiveLocale>
      </body>
    </html>
  );
}
