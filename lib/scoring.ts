import type { CallStatus, Direction } from "./types";

/**
 * Game rules (PLAN.md, rule #6): a call wins if the token's price 24h after lock-in is
 * above (UP) or below (DOWN) its price at lock-in. Pure functions, unit-tested.
 */
export const WIN_POINTS = 10;
export const LONG_TAIL_BONUS = 5;
export const LONG_TAIL_LIQUIDITY = 100_000;
export const RUG_LIQUIDITY = 1_000;

export type SettleInput = {
  direction: Direction;
  priceAtCall: number | null;
  priceAtSettle: number | null;
  liquidityAtCall: number | null;
  liquidityAtSettle: number | null;
};

export type Outcome = {
  status: Exclude<CallStatus, "OPEN">;
  rugged: boolean;
  /** P1/P0 - 1; null when either price is missing */
  tokenReturn: number | null;
};

export function judge(c: SettleInput): Outcome {
  const p0 = c.priceAtCall;
  const p1 = c.priceAtSettle;
  if (!p0 || p0 <= 0) return { status: "VOID", rugged: false, tokenReturn: null };

  // Rug / dead token: no price, or liquidity gone. Counts as DOWN.
  const rugged = !p1 || p1 <= 0 || (c.liquidityAtSettle !== null && c.liquidityAtSettle < RUG_LIQUIDITY);
  if (rugged) {
    return { status: c.direction === "DOWN" ? "WIN" : "LOSS", rugged: true, tokenReturn: p1 && p1 > 0 ? p1 / p0 - 1 : -1 };
  }

  const tokenReturn = p1 / p0 - 1;
  if (tokenReturn === 0) return { status: "VOID", rugged: false, tokenReturn };
  const wentUp = tokenReturn > 0;
  const won = (c.direction === "UP") === wentUp;
  return { status: won ? "WIN" : "LOSS", rugged: false, tokenReturn };
}

/** Multiplier from the number of consecutive wins *before* this one: 0-2 → ×1, 3-5 → ×1.5, 6+ → ×2. */
export function streakMultiplier(streakBefore: number): number {
  if (streakBefore >= 6) return 2;
  if (streakBefore >= 3) return 1.5;
  return 1;
}

export function pointsForWin(streakBefore: number, liquidityAtCall: number | null): number {
  const bonus = liquidityAtCall !== null && liquidityAtCall < LONG_TAIL_LIQUIDITY ? LONG_TAIL_BONUS : 0;
  return Math.round(WIN_POINTS * streakMultiplier(streakBefore)) + bonus;
}

export type UserTotals = {
  totalPoints: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
};

export type ScoredCall = Outcome & { points: number };

/**
 * Applies outcomes in settle order to a user's totals.
 * WIN extends the streak, LOSS resets it, VOID leaves it untouched.
 */
export function applyOutcomes(
  start: UserTotals,
  calls: (SettleInput & { outcome: Outcome })[],
): { totals: UserTotals; scored: ScoredCall[] } {
  const t = { ...start };
  const scored: ScoredCall[] = [];
  for (const c of calls) {
    let points = 0;
    if (c.outcome.status === "WIN") {
      points = pointsForWin(t.currentStreak, c.liquidityAtCall);
      t.totalPoints += points;
      t.wins += 1;
      t.currentStreak += 1;
      t.bestStreak = Math.max(t.bestStreak, t.currentStreak);
    } else if (c.outcome.status === "LOSS") {
      t.losses += 1;
      t.currentStreak = 0;
    }
    scored.push({ ...c.outcome, points });
  }
  return { totals: t, scored };
}
