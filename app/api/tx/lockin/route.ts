import { PublicKey } from "@solana/web3.js";
import { errorJson, isWallet, json } from "@/lib/api";
import { getOrBuildDeck } from "@/lib/deck";
import { buildLockInTx, MAX_TX_BYTES, txSize } from "@/lib/memo";
import { db } from "@/lib/supabase";
import { deckDate } from "@/lib/time";
import { serverConnection } from "@/lib/verify";
import type { Direction } from "@/lib/types";

/**
 * POST { account, calls: [{ mint, direction: "UP" | "DOWN" }] }
 * Returns today's unsigned lock-in transaction (fee payer = account) as base64, for clients that
 * don't build Solana transactions themselves (the Android app). The wallet signs and sends it;
 * the client then posts the signature to /api/calls/submit, which verifies it onchain as usual.
 */
export async function POST(req: Request) {
  let body: { account?: unknown; calls?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const account = typeof body.account === "string" ? body.account : "";
  if (!isWallet(account)) return json({ error: "Invalid account" }, 400);
  if (!Array.isArray(body.calls) || body.calls.length === 0) return json({ error: "No calls" }, 400);

  try {
    const date = deckDate();
    const deck = await getOrBuildDeck(date);
    const onDeck = new Set(deck.map((c) => c.mint));

    const seen = new Set<string>();
    const calls: { mint: string; direction: Direction }[] = [];
    for (const c of body.calls as { mint?: unknown; direction?: unknown }[]) {
      const mint = typeof c?.mint === "string" ? c.mint : "";
      const direction = c?.direction === "UP" || c?.direction === "DOWN" ? c.direction : null;
      if (!onDeck.has(mint) || !direction) return json({ error: `Not a valid call for today's deck: ${mint}` }, 400);
      if (seen.has(mint)) return json({ error: "Duplicate token in calls" }, 400);
      seen.add(mint);
      calls.push({ mint, direction });
    }

    const { data: existing, error } = await db()
      .from("calls")
      .select("mint")
      .eq("wallet", account)
      .eq("deck_date", date)
      .in("mint", calls.map((c) => c.mint));
    if (error) throw error;
    if (existing?.length) return json({ error: "Some of these tokens are already locked in today", already: existing.map((r) => r.mint) }, 409);

    const tx = buildLockInTx(new PublicKey(account), date, calls);
    const { blockhash, lastValidBlockHeight } = await serverConnection().getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    const size = txSize(tx);
    if (size > MAX_TX_BYTES) return json({ error: `Transaction too large (${size} bytes)` }, 400);

    return json({
      deckDate: date,
      transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
      lastValidBlockHeight,
    });
  } catch (e) {
    return errorJson(e);
  }
}
