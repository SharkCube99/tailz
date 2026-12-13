"use client";

import { motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import type { Card, Direction } from "@/lib/types";
import { age, capStat, pct, shortAddr, usdCompact, usdPrice } from "@/lib/format";
import { Sparkline } from "./Sparkline";

const SWIPE_THRESHOLD = 110;
const SOURCE_LABEL: Record<Card["source"], string> = { trending: "🔥 Trending", new: "🌱 Fresh", volume: "📈 Volume" };

export const cardVariants = {
  enter: { scale: 0.95, y: 14, opacity: 0 },
  center: { scale: 1, y: 0, opacity: 1 },
  exit: (dir: Direction) => ({
    x: dir === "UP" ? 520 : -520,
    rotate: dir === "UP" ? 22 : -22,
    opacity: 0,
    transition: { duration: 0.32, ease: "easeIn" as const },
  }),
};

export function SwipeCard({
  card,
  active,
  depth,
  onSwipe,
}: {
  card: Card;
  active: boolean;
  depth: number;
  onSwipe: (dir: Direction) => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-16, 16]);
  const upOpacity = useTransform(x, [20, SWIPE_THRESHOLD], [0, 1]);
  const downOpacity = useTransform(x, [-SWIPE_THRESHOLD, -20], [1, 0]);
  const glow = useTransform(
    x,
    [-SWIPE_THRESHOLD, 0, SWIPE_THRESHOLD],
    ["0 0 0 2px rgba(251,113,133,.9)", "0 0 0 1px rgba(255,255,255,.08)", "0 0 0 2px rgba(52,211,153,.9)"],
  );

  function handleDragEnd(_: unknown, info: PanInfo) {
    const power = info.offset.x + info.velocity.x * 0.2;
    if (power > SWIPE_THRESHOLD) onSwipe("UP");
    else if (power < -SWIPE_THRESHOLD) onSwipe("DOWN");
  }

  const change = card.priceChange24h;

  return (
    <motion.div
      className="absolute inset-0 touch-none select-none"
      style={{ x, rotate, zIndex: 10 - depth, boxShadow: active ? glow : undefined }}
      variants={cardVariants}
      initial="enter"
      animate={{ ...cardVariants.center, scale: 1 - depth * 0.04, y: depth * 12 }}
      exit="exit"
      drag={active ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.9}
      onDragEnd={handleDragEnd}
      whileDrag={{ cursor: "grabbing" }}
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-zinc-800 to-zinc-900 p-5">
        {/* swipe stamps */}
        <motion.div
          style={{ opacity: upOpacity }}
          className="pointer-events-none absolute right-5 top-5 z-10 rotate-12 rounded-xl border-4 border-emerald-400 px-3 py-1 text-xl font-black tracking-wider text-emerald-400"
        >
          UP ↑
        </motion.div>
        <motion.div
          style={{ opacity: downOpacity }}
          className="pointer-events-none absolute left-5 top-5 z-10 -rotate-12 rounded-xl border-4 border-rose-400 px-3 py-1 text-xl font-black tracking-wider text-rose-400"
        >
          DOWN ↓
        </motion.div>

        <div className="flex items-center gap-3">
          {card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.imageUrl} alt="" draggable={false} className="h-14 w-14 rounded-full bg-zinc-700 object-cover" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-500/30 text-xl font-bold">
              {card.symbol.slice(0, 2)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-2xl font-black">${card.symbol}</div>
            <div className="truncate text-sm text-white/50">{card.name}</div>
          </div>
          <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/70">
            {SOURCE_LABEL[card.source]}
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between">
          <div className="text-3xl font-bold tabular-nums">{usdPrice(card.priceUsd)}</div>
          {change !== null && (
            <div className={`text-lg font-bold tabular-nums ${change >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {pct(change)} <span className="text-xs font-medium text-white/40">24h</span>
            </div>
          )}
        </div>

        <Sparkline points={card.sparkline} className="mt-3 h-24 w-full" />

        <div className="mt-4 grid grid-cols-4 gap-1.5 text-center">
          <Stat {...capStat(card)} />
          <Stat label="Liquidity" value={usdCompact(card.liquidityUsd)} />
          <Stat label="Vol 24h" value={usdCompact(card.volume24hUsd)} />
          <Stat label="Pool age" value={age(card.poolCreatedAt)} />
        </div>

        <div className="mt-auto pt-4 text-center">
          <div className="text-lg font-bold leading-tight">Will ${card.symbol} go up or down in the next 24h?</div>
          <div className="mt-1 text-xs text-white/45">
            <span className="text-rose-300">← down</span> · <span className="text-emerald-300">up →</span>
          </div>
          <a
            href={`https://www.geckoterminal.com/solana/pools/${card.poolAddress}`}
            target="_blank"
            rel="noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="mt-1 inline-block font-mono text-xs text-white/40 underline-offset-2 hover:underline"
          >
            {shortAddr(card.mint, 6)} ↗
          </a>
        </div>
      </div>
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/5 px-1 py-2.5">
      <div className="truncate text-[10px] uppercase tracking-wide text-white/40">{label}</div>
      <div className="truncate text-[15px] font-bold tabular-nums">{value}</div>
    </div>
  );
}
