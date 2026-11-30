import { headers } from "next/headers";
import { copy } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { siteGateResponse } from "@/lib/site-gate";

export const dynamic = "force-dynamic";

/** Root 404. No site chrome, and no app shell when the visitor gate denies. */
export default async function GlobalNotFound() {
  const denied = siteGateResponse((await headers()).get("authorization"));
  if (denied) {
    return (
      <html lang="en">
        <body>Authentication required.</body>
      </html>
    );
  }
  const locale = await getLocale();
  const t = copy(locale);
  return (
    <html lang={locale === "pt" ? "pt-BR" : "en"}>
      <body>
        <h1>{t.missingTitle}</h1>
        <p>{t.missingBody}</p>
      </body>
    </html>
  );
}
