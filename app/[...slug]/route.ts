import { gatedMissedPage } from "@/lib/missed-page";

export const dynamic = "force-dynamic";

/**
 * Unknown URLs land here instead of the app shell. A normalized cron path can
 * skip the middleware and still miss the real route, which used to render the
 * full not-found page. Without the visitor password this is only the plain
 * 401. With the password, the response is a short 404 and not the app shell.
 */
export const GET = gatedMissedPage;
export const HEAD = gatedMissedPage;
export const POST = gatedMissedPage;
export const PUT = gatedMissedPage;
export const PATCH = gatedMissedPage;
export const DELETE = gatedMissedPage;
export const OPTIONS = gatedMissedPage;
