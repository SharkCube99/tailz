"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { shortAddr } from "@/lib/format";
import type { LeaderboardResponse } from "@/lib/types";

type Range = "all" | "daily";
const MEDAL = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage() {
  const { publicKey } = useWallet();
  const me = publicKey?.toBase58();
  const [range, setRange] = useState<Range>("all");
  const [result, setResult] = useState<{ range: Range; data?: LeaderboardResponse; error?: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/leaderboard?range=${range}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
        if (!cancelled) setResult({ range, data: body as LeaderboardResponse });
      })
      .catch((e: Error) => !cancelled && setResult({ range, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [range]);

  const current = result?.range === range ? result : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">Leaderboard</h1>
        <p className="text-sm text-white/45">Ranked by Alpha Score: points from correct calls.</p>
      </div>

      <div className="grid grid-cols-2 rounded-full bg-white/5 p-1 text-sm font-semibold" role="tablist">
        {(["all", "daily"] as const).map((r) => (
          <button
            key={r}
            role="tab"
            aria-selected={range === r}
            onClick={() => setRange(r)}
            className={`rounded-full py-2 transition ${range === r ? "bg-violet-500 text-white" : "text-white/50"}`}
          >
            {r === "all" ? "All-time" : "Today"}
          </button>
        ))}
      </div>

      {current?.error && <p className="py-10 text-center text-sm text-rose-300">{current.error}</p>}
      {!current && (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/10 border-t-violet-400" />
        </div>
      )}
      {current?.data && current.data.entries.length === 0 && (
        <div className="py-14 text-center">
          <p className="text-3xl">🏆</p>
          <p className="mt-2 font-bold">No settled calls {range === "daily" ? "today" : "yet"}</p>
          <p className="mt-1 text-sm text-white/45">Calls settle 24h after lock-in. Be the first on the board.</p>
        </div>
      )}
      {current?.data && current.data.entries.length > 0 && (
        <ol className="space-y-2">
          {current.data.entries.map((e, i) => {
            const isMe = e.wallet === me;
            const settled = e.wins + e.losses;
            return (
              <li key={e.wallet}>
                <Link
                  href={`/profile/${e.wallet}`}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 transition hover:bg-white/10 ${
                    isMe ? "border border-violet-400/60 bg-violet-500/15" : "bg-white/5"
                  }`}
                >
                  <span className="w-7 text-center text-lg font-black tabular-nums text-white/60">
                    {MEDAL[i] ?? i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-sm font-semibold">
                      {shortAddr(e.wallet)} {isMe && <span className="font-sans text-xs text-violet-300">(you)</span>}
                    </span>
                    <span className="text-xs text-white/45">
                      {e.wins}W / {e.losses}L
                      {settled > 0 && ` · ${Math.round((e.wins / settled) * 100)}%`}
                      {e.streak ? ` · ${e.streak}🔥` : ""}
                    </span>
                  </span>
                  <span className="text-xl font-black tabular-nums">{e.points}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
