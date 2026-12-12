import "server-only";
import { solPriceUsd, tokenPrices } from "./coingecko";
import { loadDeck } from "./deck";
import { db } from "./supabase";
import { settleWindowMs } from "./time";
import { verifyLockIn, VerifyError } from "./verify";
import type { Direction } from "./types";

export type RecordedLockIn = {
  count: number;
  deckDate: string;
  signature: string;
  settleAt: string;
  calls: { mint: string; direction: Direction }[];
};

/**
 * Verifies a lock-in memo transaction onchain, snapshots prices from CoinGecko (never from the client)
 * and stores the calls atomically. Shared by the app's submit route and the Blink.
 * Throws VerifyError with an HTTP status for anything the caller should report.
 */
export async function recordLockIn(signature: string, wallet: string): Promise<RecordedLockIn> {
  const lock = await verifyLockIn(signature, wallet);

  // Every called token must be on that day's deck.
  const deck = await loadDeck(lock.deckDate);
  const byMint = new Map(deck.map((c) => [c.mint, c]));
  const notOnDeck = lock.calls.find((c) => !byMint.has(c.mint));
  if (notOnDeck) throw new VerifyError(400, `Token not on the ${lock.deckDate} deck: ${notOnDeck.mint}`);

  // Server-side price snapshot at call time.
  const [prices, sol] = await Promise.all([tokenPrices(lock.calls.map((c) => c.mint)), solPriceUsd()]);
  const rows = lock.calls.map((c) => {
    const p = prices[c.mint];
    const card = byMint.get(c.mint)!;
    return {
      mint: c.mint,
      direction: c.direction,
      // Fall back to the deck snapshot if CoinGecko has no live price this instant.
      price_at_call: p?.priceUsd ?? card.priceUsd,
      sol_at_call: sol,
      liquidity_at_call: p?.reserveUsd ?? card.liquidityUsd,
    };
  });

  const settleAt = new Date(lock.blockTime.getTime() + settleWindowMs());
  const { data, error } = await db().rpc("submit_calls", {
    p_wallet: wallet,
    p_signature: lock.signature,
    p_deck_date: lock.deckDate,
    p_called_at: lock.blockTime.toISOString(),
    p_settle_at: settleAt.toISOString(),
    p_calls: rows,
  });
  if (error) {
    if (error.code === "23505") throw new VerifyError(409, "These calls were already submitted");
    throw error;
  }

  return {
    count: data as number,
    deckDate: lock.deckDate,
    signature: lock.signature,
    settleAt: settleAt.toISOString(),
    calls: lock.calls,
  };
}
