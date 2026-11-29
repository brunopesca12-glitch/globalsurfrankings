import { formatUsd } from "@/lib/format";

/** Shown in every prize-money column while no sponsor purse is published. */
export const MONEY_BLANK = "—";

/**
 * Prize-money figures are published only when GSR_PRIZE_MONEY is on.
 * Default is off: columns stay on screen and stay blank. No invented amounts.
 * COMPLIANCE: Must only be enabled in production with prior written Compliance approval. Prerequisites: a Brazilian LTDA with CNPJ, a contracted escrow or payment split, and final Terms published.
 */
export function prizeMoneyPublished(env: NodeJS.ProcessEnv = process.env): boolean {
  // COMPLIANCE: Must only be enabled in production with prior written Compliance approval. Prerequisites: a Brazilian LTDA with CNPJ, a contracted escrow or payment split, and final Terms published.
  const flag = env.GSR_PRIZE_MONEY?.trim().toLowerCase() ?? "";
  return flag === "on" || flag === "1" || flag === "true";
}

/**
 * Season One has no prize money. Payment orders are created only when
 * GSR_PAYOUTS_ENABLED is on. Default is off, including when GSR_PRIZE_MONEY is on.
 * The Monday split stays in the order builder for a later season.
 * COMPLIANCE: Must only be enabled in production with prior written Compliance approval. Prerequisites: a Brazilian LTDA with CNPJ, a contracted escrow or payment split, and final Terms published.
 */
export function payoutsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  // COMPLIANCE: Must only be enabled in production with prior written Compliance approval. Prerequisites: a Brazilian LTDA with CNPJ, a contracted escrow or payment split, and final Terms published.
  const flag = env.GSR_PAYOUTS_ENABLED?.trim().toLowerCase() ?? "";
  return flag === "on" || flag === "1" || flag === "true";
}

/** Allowed public clause. It does not say that a prize exists or that it does not. */
export const NO_PAYMENT_RIGHT =
  "Taking part does not create a right to a prize, a payment, or remuneration.";

export const PAYOUTS_CLOSED = {
  published: false,
  note: NO_PAYMENT_RIGHT,
  orders: [] as const,
};

/** Sent while payouts are off. The note stays on PAYOUTS_CLOSED so it can be restored. */
export function payoutsClosedBody(): Pick<typeof PAYOUTS_CLOSED, "published" | "orders"> {
  return { published: PAYOUTS_CLOSED.published, orders: PAYOUTS_CLOSED.orders };
}

export function formatMoneyColumn(cents: number | null | undefined): string {
  if (cents == null) return MONEY_BLANK;
  return formatUsd(cents);
}
