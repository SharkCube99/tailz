import "server-only";
import { db } from "./supabase";
import type { Sentiment } from "./types";

/** Crowd sentiment keyed by `${deckDate}|${mint}`. */
export async function crowdSentiment(dates: string[]): Promise<Map<string, Sentiment>> {
  const out = new Map<string, Sentiment>();
  if (!dates.length) return out;
  const { data, error } = await db().rpc("crowd_sentiment", { p_dates: [...new Set(dates)] });
  if (error) throw error;
  for (const r of (data ?? []) as { deck_date: string; mint: string; up: number; down: number }[]) {
    out.set(`${r.deck_date}|${r.mint}`, { up: r.up, down: r.down });
  }
  return out;
}
