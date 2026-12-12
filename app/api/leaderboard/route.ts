import type { NextRequest } from "next/server";
import { errorJson, json } from "@/lib/api";
import { db } from "@/lib/supabase";
import { deckDate } from "@/lib/time";
import type { LeaderboardEntry, LeaderboardResponse } from "@/lib/types";

const LIMIT = 50;

/** GET /api/leaderboard?range=all|daily */
export async function GET(req: NextRequest) {
  const range = req.nextUrl.searchParams.get("range") === "daily" ? "daily" : "all";
  try {
    let entries: LeaderboardEntry[];
    if (range === "daily") {
      const { data, error } = await db().rpc("leaderboard_daily", { p_day: deckDate(), p_limit: LIMIT });
      if (error) throw error;
      entries = (data ?? []).map((r: { wallet: string; points: number; wins: number; losses: number }) => ({
        wallet: r.wallet,
        points: r.points,
        wins: r.wins,
        losses: r.losses,
        streak: null,
      }));
    } else {
      const { data, error } = await db()
        .from("users")
        .select("wallet, total_points, wins, losses, current_streak")
        .or("wins.gt.0,losses.gt.0")
        .order("total_points", { ascending: false })
        .order("wins", { ascending: false })
        .limit(LIMIT);
      if (error) throw error;
      entries = (data ?? []).map((r) => ({
        wallet: r.wallet,
        points: r.total_points,
        wins: r.wins,
        losses: r.losses,
        streak: r.current_streak,
      }));
    }
    const body: LeaderboardResponse = { range, day: deckDate(), entries };
    return json(body);
  } catch (e) {
    return errorJson(e);
  }
}
