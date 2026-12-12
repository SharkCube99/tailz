import "server-only";
import { num, solPriceUsd, tokenPrices } from "./coingecko";
import { applyOutcomes, judge, type UserTotals } from "./scoring";
import { db } from "./supabase";
import type { Direction } from "./types";

type OpenCall = {
  id: string;
  wallet: string;
  mint: string;
  direction: Direction;
  price_at_call: number | null;
  liquidity_at_call: number | null;
  settle_at: string;
};

export type SettleReport = { due: number; settled: number; wallets: number; skipped: number; errors: string[] };

/**
 * Settles every OPEN call whose settle_at has passed (optionally for one wallet).
 * Safe to run concurrently (cron + on-view): settle_wallet rejects stale writes.
 */
export async function settleDue(opts: { wallet?: string; limit?: number } = {}): Promise<SettleReport> {
  const report: SettleReport = { due: 0, settled: 0, wallets: 0, skipped: 0, errors: [] };

  let q = db()
    .from("calls")
    .select("id, wallet, mint, direction, price_at_call, liquidity_at_call, settle_at")
    .eq("status", "OPEN")
    .lte("settle_at", new Date().toISOString())
    .order("settle_at")
    .limit(opts.limit ?? 1000);
  if (opts.wallet) q = q.eq("wallet", opts.wallet);
  const { data, error } = await q;
  if (error) throw error;
  const due = (data ?? []) as OpenCall[];
  report.due = due.length;
  if (!due.length) return report;

  // One batched price fetch for every token due, plus SOL for context.
  const [prices, sol] = await Promise.all([
    tokenPrices(due.map((c) => c.mint)),
    solPriceUsd().catch(() => null),
  ]);

  const byWallet = new Map<string, OpenCall[]>();
  for (const c of due) byWallet.set(c.wallet, [...(byWallet.get(c.wallet) ?? []), c]);

  for (const [wallet, calls] of byWallet) {
    try {
      const { data: u, error: uErr } = await db()
        .from("users")
        .select("total_points, wins, losses, current_streak, best_streak")
        .eq("wallet", wallet)
        .single();
      if (uErr) throw uErr;
      const start: UserTotals = {
        totalPoints: u.total_points,
        wins: u.wins,
        losses: u.losses,
        currentStreak: u.current_streak,
        bestStreak: u.best_streak,
      };

      const inputs = calls.map((c) => {
        const p = prices[c.mint];
        const input = {
          direction: c.direction,
          priceAtCall: num(c.price_at_call),
          priceAtSettle: p?.priceUsd ?? null,
          liquidityAtCall: num(c.liquidity_at_call),
          liquidityAtSettle: p?.reserveUsd ?? null,
        };
        return { ...input, outcome: judge(input) };
      });
      const { totals, scored } = applyOutcomes(start, inputs);

      const { error: rpcErr } = await db().rpc("settle_wallet", {
        p_wallet: wallet,
        p_expected: {
          total_points: start.totalPoints,
          wins: start.wins,
          losses: start.losses,
          current_streak: start.currentStreak,
        },
        p_calls: calls.map((c, i) => ({
          id: c.id,
          status: scored[i].status,
          price_at_settle: inputs[i].priceAtSettle,
          sol_at_settle: sol,
          token_return: scored[i].tokenReturn,
          points: scored[i].points,
          rugged: scored[i].rugged,
        })),
        p_totals: {
          total_points: totals.totalPoints,
          wins: totals.wins,
          losses: totals.losses,
          current_streak: totals.currentStreak,
          best_streak: totals.bestStreak,
        },
      });
      if (rpcErr) {
        if (rpcErr.code === "40001") {
          report.skipped += calls.length; // another settler got there first
          continue;
        }
        throw rpcErr;
      }
      report.settled += calls.length;
      report.wallets += 1;
    } catch (e) {
      report.errors.push(`${wallet.slice(0, 6)}: ${(e as Error).message}`);
    }
  }
  return report;
}

/** Settle one wallet's overdue calls before showing its profile. Never throws: the cron is the backstop. */
export async function settleWalletQuietly(wallet: string): Promise<void> {
  try {
    const r = await settleDue({ wallet, limit: 100 });
    if (r.errors.length) console.error("[settle]", r.errors.join("; "));
  } catch (e) {
    console.error("[settle]", (e as Error).message);
  }
}
