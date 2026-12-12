/** Deck day is the UTC calendar date, formatted YYYY-MM-DD. */
export function deckDate(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return deckDate(d);
}

export function settleWindowMs(): number {
  const h = Number(process.env.SETTLE_WINDOW_HOURS ?? "24");
  return (Number.isFinite(h) && h > 0 ? h : 24) * 3_600_000;
}
