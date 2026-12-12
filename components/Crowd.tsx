import type { Direction, Sentiment } from "@/lib/types";

export function upPct(s: Sentiment): number | null {
  const n = s.up + s.down;
  return n === 0 ? null : Math.round((s.up / n) * 100);
}

/** Thin green/red bar with "% up" label. */
export function CrowdBar({ s, className = "" }: { s: Sentiment | null | undefined; className?: string }) {
  if (!s || s.up + s.down === 0) return <span className={`text-[11px] text-white/35 ${className}`}>no crowd yet</span>;
  const pct = upPct(s)!;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] text-white/55 ${className}`} title={`${s.up} up · ${s.down} down`}>
      <span className="relative h-1.5 w-12 overflow-hidden rounded-full bg-rose-400/70">
        <span className="absolute inset-y-0 left-0 bg-emerald-400" style={{ width: `${pct}%` }} />
      </span>
      <span className="whitespace-nowrap">crowd {pct}% up</span>
    </span>
  );
}

/** Message shown right after a swipe. Counts are players who already locked in today. */
export function crowdMessage(symbol: string, dir: Direction, s: Sentiment): string {
  const n = s.up + s.down;
  if (n === 0) return `You're the first to call $${symbol}`;
  const same = dir === "UP" ? s.up : s.down;
  const pct = Math.round((same / n) * 100);
  const word = (d: Direction) => (d === "UP" ? "up" : "down");
  const opposite: Direction = dir === "UP" ? "DOWN" : "UP";
  if (n === 1) return same ? `1 other player also said ${word(dir)}` : `Contrarian! 1 other player said ${word(opposite)}`;
  if (pct >= 50) return `${pct}% of ${n} players agree with you`;
  return `Contrarian! ${n - same} of ${n} players said ${word(opposite)}`;
}
