import { describe, expect, it } from "vitest";
import { GET as periodGet } from "@/app/api/payment-orders/[period]/route";
import { GET as indexGet } from "@/app/api/payment-orders/route";
import { PayoutsClosedError, loadPublication } from "@/lib/payment-publish";
import { PAYOUTS_CLOSED, payoutsEnabled } from "@/lib/prize";
import { SEASON_ONE_PURSE } from "@/app/purse/page";
import { mondayCount, SEASON_ONE } from "@/lib/seasons";

const closedEnv = {
  ...process.env,
  GSR_PAYOUTS_ENABLED: undefined,
  GSR_PRIZE_MONEY: "on",
};

describe("Season One payout gate", () => {
  it("keeps the Monday divisor in the calendar and stays closed by default", () => {
    expect(mondayCount(SEASON_ONE.startsOn, SEASON_ONE.endsOn)).toBe(43);
    expect(payoutsEnabled(closedEnv)).toBe(false);
    expect(payoutsEnabled({ ...closedEnv, GSR_PAYOUTS_ENABLED: "off" })).toBe(false);
    expect(payoutsEnabled({ ...closedEnv, GSR_PAYOUTS_ENABLED: "on" })).toBe(true);
    expect(SEASON_ONE_PURSE).toBe(
      "Season One: no prize money and no sponsor. The purse starts at zero and only grows (Art. 27).",
    );
  });

  it("refuses to build a publication while payouts are off", async () => {
    const previous = process.env.GSR_PAYOUTS_ENABLED;
    const prize = process.env.GSR_PRIZE_MONEY;
    delete process.env.GSR_PAYOUTS_ENABLED;
    process.env.GSR_PRIZE_MONEY = "on";
    await expect(loadPublication()).rejects.toBeInstanceOf(PayoutsClosedError);
    if (previous === undefined) delete process.env.GSR_PAYOUTS_ENABLED;
    else process.env.GSR_PAYOUTS_ENABLED = previous;
    if (prize === undefined) delete process.env.GSR_PRIZE_MONEY;
    else process.env.GSR_PRIZE_MONEY = prize;
  });

  it("returns no orders from the payment-order API, including the demo file", async () => {
    const previous = process.env.GSR_PAYOUTS_ENABLED;
    const prize = process.env.GSR_PRIZE_MONEY;
    delete process.env.GSR_PAYOUTS_ENABLED;
    process.env.GSR_PRIZE_MONEY = "on";

    const index = await indexGet(new Request("http://localhost/api/payment-orders"));
    const week = await periodGet(new Request("http://localhost/api/payment-orders/2027-W01"), {
      params: Promise.resolve({ period: "2027-W01" }),
    });
    const demo = await periodGet(new Request("http://localhost/api/payment-orders/demo"), {
      params: Promise.resolve({ period: "demo" }),
    });

    expect(index.status).toBe(200);
    expect(week.status).toBe(200);
    expect(demo.status).toBe(200);
    expect(await index.json()).toEqual(PAYOUTS_CLOSED);
    expect(await week.json()).toEqual(PAYOUTS_CLOSED);
    expect(await demo.json()).toEqual(PAYOUTS_CLOSED);

    if (previous === undefined) delete process.env.GSR_PAYOUTS_ENABLED;
    else process.env.GSR_PAYOUTS_ENABLED = previous;
    if (prize === undefined) delete process.env.GSR_PRIZE_MONEY;
    else process.env.GSR_PRIZE_MONEY = prize;
  });
});
