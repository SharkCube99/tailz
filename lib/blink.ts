import "server-only";
import type { ActionGetResponse, CompletedAction, NextAction } from "@solana/actions-spec";
import { age, capStat, pct, usdCompact, usdPrice } from "./format";
import type { Card, Sentiment } from "./types";

/** Solana mainnet CAIP-2 id, as defined by the Solana Actions spec (`BLOCKCHAIN_IDS.mainnet`). */
export const SOLANA_MAINNET = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

/** Headers every Actions API response (and actions.json) must carry, per the spec's ACTIONS_CORS_HEADERS. */
export const ACTION_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "Content-Type": "application/json",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": SOLANA_MAINNET,
  "Cache-Control": "no-store",
};

export function actionJson(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: ACTION_HEADERS });
}

/** Spec error shape: `{ message }` with a 4xx/5xx status. */
export function actionError(message: string, status = 400) {
  return actionJson({ message }, status);
}

export function actionOptions() {
  return new Response(null, { status: 204, headers: ACTION_HEADERS });
}

export function cardImageUrl(origin: string, card: Card | null) {
  return card ? `${origin}/api/actions/image?mint=${card.mint}` : `${origin}/api/actions/image`;
}

function crowdLine(s: Sentiment | undefined) {
  const n = (s?.up ?? 0) + (s?.down ?? 0);
  if (!s || n === 0) return "No crowd calls yet: be the first.";
  return `Crowd: ${Math.round((s.up / n) * 100)}% of ${n} player${n === 1 ? "" : "s"} said up.`;
}

/** The swipe action for one card: two transaction buttons, Up and Down. */
export function cardAction(opts: {
  origin: string;
  card: Card;
  total: number;
  sentiment?: Sentiment;
  note?: string;
  error?: string;
}): ActionGetResponse & NextAction {
  const { origin, card, total, sentiment, note, error } = opts;
  const href = (dir: "U" | "D") => `${origin}/api/actions/swipe?i=${card.position}&dir=${dir}`;
  const stats = [
    `${usdPrice(card.priceUsd)} (${pct(card.priceChange24h)} 24h)`,
    `${capStat(card).label.toLowerCase()} ${capStat(card).value}`,
    `liquidity ${usdCompact(card.liquidityUsd)}`,
    `vol ${usdCompact(card.volume24hUsd)}`,
    `pool age ${age(card.poolCreatedAt)}`,
  ].join(" · ");
  return {
    type: "action",
    icon: cardImageUrl(origin, card),
    title: `$${card.symbol}: up or down in 24h?`,
    description: [
      note,
      `${card.name}. ${stats}.`,
      crowdLine(sentiment),
      `Card ${card.position + 1} of ${total} on today's Tailz deck. Your call is written onchain as a Solana memo (network fee only). Game only, no money staked.`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    label: "Call it",
    links: {
      actions: [
        { type: "transaction", label: "↓ Down", href: href("D") },
        { type: "transaction", label: "↑ Up", href: href("U") },
      ],
    },
    ...(error ? { error: { message: error } } : {}),
  };
}

export function doneAction(origin: string, wallet: string | null, note?: string): CompletedAction {
  return {
    type: "completed",
    icon: cardImageUrl(origin, null),
    title: "You're locked in for today",
    description: [
      note,
      "Every call settles 24h after you signed it, scored on CoinGecko prices.",
      wallet ? `Your results: ${origin}/profile/${wallet}` : `Results and leaderboard: ${origin}`,
      "New deck every day at 00:00 UTC.",
    ]
      .filter(Boolean)
      .join("\n\n"),
    label: "Locked in",
  };
}
