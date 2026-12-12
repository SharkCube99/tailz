import { errorJson, isWallet, json } from "@/lib/api";
import { solPriceUsd, tokenPrices } from "@/lib/coingecko";
import { loadDeck } from "@/lib/deck";
import { db } from "@/lib/supabase";
import { settleWindowMs } from "@/lib/time";
import { verifyLockIn, VerifyError } from "@/lib/verify";

/**
 * POST { signature, wallet }
 * Verifies the lock-in memo transaction onchain, snapshots prices from CoinGecko (never from the client)
 * and stores the calls atomically.
 */
export async function POST(req: Request) {
  let body: { signature?: unknown; wallet?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const signature = typeof body.signature === "string" ? body.signature : "";
  const wallet = typeof body.wallet === "string" ? body.wallet : "";
  if (!isWallet(wallet)) return json({ error: "Invalid wallet" }, 400);

  try {
    const lock = await verifyLockIn(signature, wallet);

    // Every called token must be on that day's deck.
    const deck = await loadDeck(lock.deckDate);
    const byMint = new Map(deck.map((c) => [c.mint, c]));
    const notOnDeck = lock.calls.filter((c) => !byMint.has(c.mint));
    if (notOnDeck.length) return json({ error: `Token not on the ${lock.deckDate} deck: ${notOnDeck[0].mint}` }, 400);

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
      if (error.code === "23505") return json({ error: "These calls were already submitted" }, 409);
      throw error;
    }

    return json({
      ok: true,
      count: data as number,
      deckDate: lock.deckDate,
      signature: lock.signature,
      settleAt: settleAt.toISOString(),
    });
  } catch (e) {
    if (e instanceof VerifyError) return json({ error: e.message }, e.status);
    return errorJson(e);
  }
}
