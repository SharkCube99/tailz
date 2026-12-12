import type { NextRequest } from "next/server";
import { PublicKey } from "@solana/web3.js";
import type { ActionPostRequest, TransactionResponse } from "@solana/actions-spec";
import { isWallet } from "@/lib/api";
import { actionError, actionJson, actionOptions, cardAction, doneAction } from "@/lib/blink";
import { getOrBuildDeck } from "@/lib/deck";
import { buildLockInTx } from "@/lib/memo";
import { crowdSentiment } from "@/lib/sentiment";
import { db } from "@/lib/supabase";
import { deckDate } from "@/lib/time";
import { serverConnection } from "@/lib/verify";

/**
 * Solana Action (Blink) for today's Tailz deck.
 *   GET  ?i=<position>            -> the card, with ↓ Down / ↑ Up transaction buttons
 *   POST ?i=<position>&dir=U|D    -> unsigned memo transaction for that one call (fee payer = account),
 *                                    chained to /api/actions/swipe/next which records it and serves the next card.
 */

export const OPTIONS = actionOptions;

function position(req: NextRequest): number {
  const i = Number(req.nextUrl.searchParams.get("i") ?? 0);
  return Number.isInteger(i) && i >= 0 ? i : 0;
}

export async function GET(req: NextRequest) {
  try {
    const origin = req.nextUrl.origin;
    const date = deckDate();
    const cards = await getOrBuildDeck(date);
    if (!cards.length) return actionJson(doneAction(origin, null, "Today's deck isn't ready yet. Check back soon."));
    const card = cards.find((c) => c.position === position(req)) ?? cards[0];
    const sentiment = (await crowdSentiment([date])).get(`${date}|${card.mint}`);
    return actionJson(cardAction({ origin, card, total: cards.length, sentiment }));
  } catch (e) {
    console.error("[actions/swipe GET]", e);
    return actionError("Couldn't load today's deck. Try again in a moment.", 500);
  }
}

export async function POST(req: NextRequest) {
  let body: ActionPostRequest;
  try {
    body = await req.json();
  } catch {
    return actionError("Invalid request body");
  }
  const account = typeof body?.account === "string" ? body.account : "";
  if (!isWallet(account)) return actionError("Invalid account");
  const dir = req.nextUrl.searchParams.get("dir");
  if (dir !== "U" && dir !== "D") return actionError("Pick up or down");

  try {
    const date = deckDate();
    const cards = await getOrBuildDeck(date);
    const card = cards.find((c) => c.position === position(req));
    if (!card) return actionError("That card isn't on today's deck");

    const { data: existing, error } = await db()
      .from("calls")
      .select("direction")
      .eq("wallet", account)
      .eq("deck_date", date)
      .eq("mint", card.mint)
      .maybeSingle();
    if (error) throw error;
    if (existing) {
      return actionError(`You already called $${card.symbol} ${existing.direction === "UP" ? "up" : "down"} today.`);
    }

    const payer = new PublicKey(account);
    const tx = buildLockInTx(payer, date, [{ mint: card.mint, direction: dir === "U" ? "UP" : "DOWN" }]);
    tx.recentBlockhash = (await serverConnection().getLatestBlockhash("confirmed")).blockhash;
    const transaction = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");

    const res: TransactionResponse = {
      type: "transaction",
      transaction,
      message: `Calling $${card.symbol} ${dir === "U" ? "up" : "down"} for the next 24h.`,
      links: { next: { type: "post", href: `/api/actions/swipe/next?i=${card.position}` } },
    };
    return actionJson(res);
  } catch (e) {
    console.error("[actions/swipe POST]", e);
    return actionError("Couldn't build the transaction. Try again.", 500);
  }
}
