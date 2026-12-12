import { errorJson, isWallet, json } from "@/lib/api";
import { recordLockIn } from "@/lib/lockin";
import { VerifyError } from "@/lib/verify";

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
    const r = await recordLockIn(signature, wallet);
    return json({ ok: true, count: r.count, deckDate: r.deckDate, signature: r.signature, settleAt: r.settleAt });
  } catch (e) {
    if (e instanceof VerifyError) return json({ error: e.message }, e.status);
    return errorJson(e);
  }
}
