import { errorJson, isCronAuthorized, json } from "@/lib/api";
import { buildDeck } from "@/lib/deck";
import { deckDate } from "@/lib/time";

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return json({ error: "unauthorized" }, 401);
  try {
    const date = deckDate();
    const cards = await buildDeck(date);
    return json({ deckDate: date, count: cards.length, symbols: cards.map((c) => c.symbol) });
  } catch (e) {
    return errorJson(e);
  }
}
