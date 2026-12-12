import { age, pct, usdCompact, usdPrice } from "@/lib/format";
import type { Card } from "@/lib/types";
import { Sparkline } from "../Sparkline";

/** Static phone mockup showing a real card from today's deck (no wallet or motion code on the landing page). */
export function PhoneMock({ card, next }: { card: Card | null; next: Card | null }) {
  return (
    <div className="relative mx-auto w-[290px] sm:w-[310px]">
      <div className="absolute -inset-10 -z-10 rounded-full bg-violet-600/25 blur-3xl" aria-hidden />
      <div className="rounded-[2.75rem] border border-white/15 bg-zinc-950 p-3 shadow-2xl shadow-violet-950/50">
        <div className="mx-auto mb-3 h-5 w-24 rounded-full bg-zinc-900" aria-hidden />
        <div className="flex items-center justify-between px-2 pb-3">
          <span className="text-lg font-black">
            tail<span className="text-violet-400">z</span>
          </span>
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={`h-1.5 w-3 rounded-full ${i < 3 ? (i === 1 ? "bg-rose-400" : "bg-emerald-400") : "bg-white/15"}`} />
            ))}
          </span>
        </div>

        <div className="relative h-[400px]">
          {next && (
            <div className="absolute inset-x-3 top-3 h-full rounded-3xl border border-white/5 bg-zinc-800/60" aria-hidden />
          )}
          {card ? (
            <div className="absolute inset-0 flex rotate-[-3deg] flex-col rounded-3xl border border-white/10 bg-gradient-to-b from-zinc-800 to-zinc-900 p-4 shadow-xl">
              <div className="absolute right-4 top-4 rotate-12 rounded-lg border-[3px] border-emerald-400 px-2 py-0.5 text-sm font-black text-emerald-400">
                UP ↑
              </div>
              <div className="flex items-center gap-2.5">
                {card.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={card.imageUrl} alt="" className="h-10 w-10 rounded-full bg-zinc-700 object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/30 text-xs font-bold">
                    {card.symbol.slice(0, 2)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-lg font-black">${card.symbol}</div>
                  <div className="truncate text-xs text-white/45">{card.name}</div>
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-2xl font-black tabular-nums">{usdPrice(card.priceUsd)}</span>
                <span className={`text-sm font-bold ${(card.priceChange24h ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {pct(card.priceChange24h)}
                </span>
              </div>
              <Sparkline points={card.sparkline} className="mt-3 h-24 w-full" />
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                {[
                  ["Liquidity", usdCompact(card.liquidityUsd)],
                  ["Vol 24h", usdCompact(card.volume24hUsd)],
                  ["Age", age(card.poolCreatedAt)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-white/5 px-1 py-2">
                    <div className="text-[9px] uppercase tracking-wider text-white/40">{k}</div>
                    <div className="text-xs font-bold">{v}</div>
                  </div>
                ))}
              </div>
              <p className="mt-auto text-center text-sm font-bold">Up or down in the next 24h?</p>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center rounded-3xl border border-white/10 bg-zinc-900 text-sm text-white/50">
              Today&apos;s deck is shuffling…
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-6 pb-3" aria-hidden>
          <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-rose-400/60 text-xl text-rose-400">↓</span>
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/50">↺</span>
          <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-emerald-400/60 text-xl text-emerald-400">↑</span>
        </div>
      </div>
    </div>
  );
}
