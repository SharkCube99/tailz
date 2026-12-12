import "server-only";
import { num } from "./coingecko";
import { crowdSentiment } from "./sentiment";
import { db } from "./supabase";
import type { CallStatus, Direction, Profile, ProfileCall } from "./types";

type CallRow = {
  id: string;
  mint: string;
  deck_date: string;
  direction: Direction;
  status: CallStatus;
  price_at_call: number | null;
  price_at_settle: number | null;
  sol_at_call: number | null;
  sol_at_settle: number | null;
  token_return: number | null;
  points: number;
  rugged: boolean;
  tx_signature: string;
  called_at: string;
  settle_at: string;
};

export async function getProfile(wallet: string, limit = 100): Promise<Profile> {
  const [{ data: user, error: userErr }, { data: callRows, error: callErr }] = await Promise.all([
    db().from("users").select("*").eq("wallet", wallet).maybeSingle(),
    db().from("calls").select("*").eq("wallet", wallet).order("called_at", { ascending: false }).limit(limit),
  ]);
  if (userErr) throw userErr;
  if (callErr) throw callErr;
  const rows = (callRows ?? []) as CallRow[];

  // Token metadata comes from the deck the call was made on.
  const meta = new Map<string, { symbol: string; name: string; image_url: string | null }>();
  const crowd = await crowdSentiment(rows.map((r) => r.deck_date));
  if (rows.length) {
    const { data: deckRows, error } = await db()
      .from("decks")
      .select("deck_date, mint, symbol, name, image_url")
      .in("mint", [...new Set(rows.map((r) => r.mint))])
      .in("deck_date", [...new Set(rows.map((r) => r.deck_date))]);
    if (error) throw error;
    for (const d of deckRows ?? []) meta.set(`${d.deck_date}|${d.mint}`, d);
  }

  const calls: ProfileCall[] = rows.map((r) => {
    const m = meta.get(`${r.deck_date}|${r.mint}`);
    return {
      id: r.id,
      mint: r.mint,
      symbol: m?.symbol ?? r.mint.slice(0, 4),
      name: m?.name ?? "",
      imageUrl: m?.image_url ?? null,
      deckDate: r.deck_date,
      direction: r.direction,
      status: r.status,
      priceAtCall: num(r.price_at_call),
      priceAtSettle: num(r.price_at_settle),
      solAtCall: num(r.sol_at_call),
      solAtSettle: num(r.sol_at_settle),
      tokenReturn: num(r.token_return),
      points: r.points,
      rugged: r.rugged,
      txSignature: r.tx_signature,
      calledAt: r.called_at,
      settleAt: r.settle_at,
      crowd: crowd.get(`${r.deck_date}|${r.mint}`) ?? null,
    };
  });

  const wins = user?.wins ?? 0;
  const losses = user?.losses ?? 0;
  // Best call = the winning call with the biggest price move.
  const bestCall =
    calls
      .filter((c) => c.status === "WIN" && c.tokenReturn !== null)
      .sort((a, b) => Math.abs(b.tokenReturn!) - Math.abs(a.tokenReturn!))[0] ?? null;

  return {
    wallet,
    totalPoints: user?.total_points ?? 0,
    wins,
    losses,
    currentStreak: user?.current_streak ?? 0,
    bestStreak: user?.best_streak ?? 0,
    winRate: wins + losses > 0 ? wins / (wins + losses) : null,
    calls,
    bestCall,
  };
}
