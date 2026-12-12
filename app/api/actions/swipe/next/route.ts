import type { NextRequest } from "next/server";
import type { NextActionPostRequest } from "@solana/actions-spec";
import { isWallet } from "@/lib/api";
import { actionError, actionJson, actionOptions, cardAction, doneAction } from "@/lib/blink";
import { getOrBuildDeck } from "@/lib/deck";
import { recordLockIn } from "@/lib/lockin";
import { crowdSentiment } from "@/lib/sentiment";
import { db } from "@/lib/supabase";
import { deckDate } from "@/lib/time";
import { VerifyError } from "@/lib/verify";

/**
 * Action-chaining callback. The blink client POSTs { account, signature } here after the swipe
 * transaction confirms. We verify and record it exactly like an in-app lock-in, then return
 * the next card this wallet hasn't called yet (or a "completed" action).
 */

export const OPTIONS = actionOptions;

export async function POST(req: NextRequest) {
  let body: NextActionPostRequest;
  try {
    body = await req.json();
  } catch {
    return actionError("Invalid request body");
  }
  const account = typeof body?.account === "string" ? body.account : "";
  const signature = typeof body?.signature === "string" ? body.signature : "";
  if (!isWallet(account)) return actionError("Invalid account");

  const origin = req.nextUrl.origin;
  const date = deckDate();
  try {
    const cards = await getOrBuildDeck(date);
    const at = Number(req.nextUrl.searchParams.get("i") ?? 0);
    const current = cards.find((c) => c.position === at) ?? cards[0];

    let note: string | undefined;
    let recordError: string | undefined;
    try {
      const r = await recordLockIn(signature, account);
      const c = r.calls[0];
      const card = cards.find((x) => x.mint === c?.mint);
      note = card ? `✓ Recorded: $${card.symbol} ${c.direction === "UP" ? "up" : "down"}. Settles in 24h.` : "✓ Recorded.";
    } catch (e) {
      if (e instanceof VerifyError && e.status === 409) note = "✓ Already recorded.";
      else recordError = e instanceof VerifyError ? e.message : "Couldn't record that call. Try again.";
      if (!(e instanceof VerifyError)) console.error("[actions/swipe/next]", e);
    }

    const [{ data: called, error }, crowd] = await Promise.all([
      db().from("calls").select("mint").eq("wallet", account).eq("deck_date", date),
      crowdSentiment([date]),
    ]);
    if (error) throw error;
    const done = new Set((called ?? []).map((r) => r.mint));

    // If recording failed, keep showing the same card so the player can retry.
    if (recordError && current && !done.has(current.mint)) {
      return actionJson(
        cardAction({ origin, card: current, total: cards.length, sentiment: crowd.get(`${date}|${current.mint}`), error: recordError }),
      );
    }

    // Next uncalled card after the current one, wrapping around the deck.
    const ordered = [...cards.filter((c) => c.position > at), ...cards.filter((c) => c.position <= at)];
    const next = ordered.find((c) => !done.has(c.mint));
    if (!next) return actionJson(doneAction(origin, account, note));
    return actionJson(
      cardAction({ origin, card: next, total: cards.length, sentiment: crowd.get(`${date}|${next.mint}`), note }),
    );
  } catch (e) {
    console.error("[actions/swipe/next]", e);
    return actionError("Something went wrong loading the next card.", 500);
  }
}
