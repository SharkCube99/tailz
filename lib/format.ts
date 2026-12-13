export function usdCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
}

/** Token prices range from $1000 to $0.00000001: keep ~4 significant digits. */
export function usdPrice(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (n >= 1) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
  const digits = Math.min(12, Math.max(4, -Math.floor(Math.log10(n)) + 3));
  return `$${n.toFixed(digits).replace(/0+$/, "")}`;
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;
}

export function age(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.now() - Date.parse(iso);
  const h = Math.floor(ms / 3_600_000);
  if (h < 48) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 60) return `${d}d`;
  return `${Math.floor(d / 30)}mo`;
}

export function shortAddr(a: string, n = 4): string {
  return a.length <= n * 2 + 1 ? a : `${a.slice(0, n)}…${a.slice(-n)}`;
}

/** Market cap stat for a card: CoinGecko market cap, or FDV (labelled as such) when market cap is unknown. */
export function capStat(card: { marketCapUsd: number | null; fdvUsd: number | null }): { label: string; value: string } {
  if (card.marketCapUsd !== null && card.marketCapUsd > 0) return { label: "Mcap", value: usdCompact(card.marketCapUsd) };
  if (card.fdvUsd !== null && card.fdvUsd > 0) return { label: "FDV", value: usdCompact(card.fdvUsd) };
  return { label: "Mcap", value: "—" };
}
