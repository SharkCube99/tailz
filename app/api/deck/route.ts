import type { NextRequest } from "next/server";
import { errorJson, isWallet, json } from "@/lib/api";
import { getOrBuildDeck } from "@/lib/deck";
import { crowdSentiment } from "@/lib/sentiment";
import { db } from "@/lib/supabase";
import { deckDate } from "@/lib/time";
import type { DeckResponse, Direction, Sentiment } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const date = deckDate();
    const cards = await getOrBuildDeck(date);

    const called: Record<string, Direction> = {};
    const wallet = req.nextUrl.searchParams.get("wallet");
    if (isWallet(wallet)) {
      const { data, error } = await db()
        .from("calls")
        .select("mint, direction")
        .eq("wallet", wallet)
        .eq("deck_date", date);
      if (error) throw error;
      for (const r of data ?? []) called[r.mint] = r.direction as Direction;
    }

    const crowd = await crowdSentiment([date]);
    const sentiment: Record<string, Sentiment> = {};
    for (const c of cards) sentiment[c.mint] = crowd.get(`${date}|${c.mint}`) ?? { up: 0, down: 0 };

    const body: DeckResponse = { deckDate: date, cards, called, sentiment };
    return json(body);
  } catch (e) {
    return errorJson(e);
  }
}
