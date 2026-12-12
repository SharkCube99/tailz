import { describe, expect, it } from "vitest";
import { applyOutcomes, judge, pointsForWin, streakMultiplier, type SettleInput } from "@/lib/scoring";

const base: SettleInput = {
  direction: "UP",
  priceAtCall: 1,
  priceAtSettle: 1.2,
  liquidityAtCall: 500_000,
  liquidityAtSettle: 500_000,
};

describe("judge", () => {
  it("UP wins when the price rises", () => expect(judge(base)).toMatchObject({ status: "WIN", rugged: false }));
  it("UP loses when the price falls", () => expect(judge({ ...base, priceAtSettle: 0.9 }).status).toBe("LOSS"));
  it("DOWN wins when the price falls", () =>
    expect(judge({ ...base, direction: "DOWN", priceAtSettle: 0.9 }).status).toBe("WIN"));
  it("DOWN loses when the price rises", () => expect(judge({ ...base, direction: "DOWN" }).status).toBe("LOSS"));
  it("reports the token return", () => expect(judge(base).tokenReturn).toBeCloseTo(0.2));
  it("an exact tie is VOID", () => expect(judge({ ...base, priceAtSettle: 1 }).status).toBe("VOID"));
  it("no call price is VOID", () => expect(judge({ ...base, priceAtCall: null }).status).toBe("VOID"));

  it("a missing settle price is a rug: DOWN wins, UP loses", () => {
    expect(judge({ ...base, priceAtSettle: null })).toMatchObject({ status: "LOSS", rugged: true, tokenReturn: -1 });
    expect(judge({ ...base, direction: "DOWN", priceAtSettle: null })).toMatchObject({ status: "WIN", rugged: true });
  });
  it("liquidity under $1k is a rug even if the price is up", () => {
    expect(judge({ ...base, liquidityAtSettle: 500 })).toMatchObject({ status: "LOSS", rugged: true });
  });
  it("unknown settle liquidity is not a rug", () => {
    expect(judge({ ...base, liquidityAtSettle: null })).toMatchObject({ status: "WIN", rugged: false });
  });
});

describe("points", () => {
  it("streak multiplier tiers", () => {
    expect([0, 2, 3, 5, 6, 20].map(streakMultiplier)).toEqual([1, 1, 1.5, 1.5, 2, 2]);
  });
  it("+5 bonus under $100k liquidity", () => {
    expect(pointsForWin(0, 500_000)).toBe(10);
    expect(pointsForWin(0, 99_999)).toBe(15);
    expect(pointsForWin(3, 50_000)).toBe(20);
    expect(pointsForWin(6, null)).toBe(20);
  });
});

describe("applyOutcomes", () => {
  const start = { totalPoints: 0, wins: 0, losses: 0, currentStreak: 0, bestStreak: 0 };
  const call = (status: "WIN" | "LOSS" | "VOID") => ({
    ...base,
    outcome: { status, rugged: false, tokenReturn: 0.1 },
  });

  it("builds a streak and applies multipliers in order", () => {
    const { totals, scored } = applyOutcomes(start, ["WIN", "WIN", "WIN", "WIN", "LOSS", "WIN"].map((s) => call(s as "WIN")));
    expect(scored.map((s) => s.points)).toEqual([10, 10, 10, 15, 0, 10]);
    expect(totals).toEqual({ totalPoints: 55, wins: 5, losses: 1, currentStreak: 1, bestStreak: 4 });
  });

  it("VOID does not break or extend a streak", () => {
    const { totals } = applyOutcomes({ ...start, currentStreak: 2, bestStreak: 2 }, [call("VOID"), call("WIN")]);
    expect(totals.currentStreak).toBe(3);
    expect(totals.wins).toBe(1);
  });
});
