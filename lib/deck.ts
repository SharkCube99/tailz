import "server-only";
import {
  addressFromId,
  newPools,
  num,
  poolSparkline,
  solPriceUsd,
  tokenCaps,
  topVolumePools,
  trendingPools,
  type Pool,
  type PoolListResult,
} from "./coingecko";
import { db } from "./supabase";
import { addDays } from "./time";
import type { Card } from "./types";

export const DECK_SIZE = 10;
// Fresh is picked first: its pools often also trend, and trending has plenty of backups.
const MIX: { source: Card["source"]; count: number }[] = [
  { source: "new", count: 3 },
  { source: "trending", count: 4 },
  { source: "volume", count: 3 },
];

// Eligibility thresholds (see PLAN.md)
const MIN_LIQUIDITY = 25_000;
const MIN_VOLUME_24H = 10_000;
const MIN_POOL_AGE_MS = 24 * 3_600_000;
/** Above this a token is not "long tail" any more (majors, tokenized stocks, blue-chip memes). */
const MAX_LIQUIDITY = 3_000_000;

const WSOL = "So11111111111111111111111111111111111111112";
/** Tokens that are never a "call": SOL itself, stables, majors that track USD. */
const EXCLUDED_MINTS = new Set([
  WSOL,
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
  "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH", // USDG
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", // USD1
]);
const STABLE_SYMBOL = /^(usd|usdc|usdt|pyusd|usds|usde|dai|fdusd|usdg|usd1|eurc|.*usd)$/i;
const WRAPPED_MAJOR = /^(w|cb|x|so|t|z)?(btc|eth)$/i;

type Candidate = Omit<Card, "position" | "sparkline" | "marketCapUsd" | "fdvUsd">;

function isExcluded(mint: string, symbol: string | undefined) {
  return EXCLUDED_MINTS.has(mint) || (symbol ? STABLE_SYMBOL.test(symbol) || WRAPPED_MAJOR.test(symbol) : false);
}

/** Pick the "interesting" side of a pool (not SOL / not a stable) and check eligibility. */
function toCandidate(pool: Pool, list: PoolListResult, source: Card["source"], solPrice: number): Candidate | null {
  const a = pool.attributes;
  const baseId = pool.relationships.base_token.data.id;
  const quoteId = pool.relationships.quote_token.data.id;
  const base = list.tokens.get(baseId);
  const quote = list.tokens.get(quoteId);
  const baseMint = base?.attributes.address ?? addressFromId(baseId);
  const quoteMint = quote?.attributes.address ?? addressFromId(quoteId);

  let side: "base" | "quote";
  if (!isExcluded(baseMint, base?.attributes.symbol)) side = "base";
  else if (!isExcluded(quoteMint, quote?.attributes.symbol)) side = "quote";
  else return null;

  const token = side === "base" ? base : quote;
  const mint = side === "base" ? baseMint : quoteMint;
  const priceUsd = num(side === "base" ? a.base_token_price_usd : a.quote_token_price_usd);
  const liquidityUsd = num(a.reserve_in_usd);
  const volume24hUsd = num(a.volume_usd?.h24);
  const createdAt = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN;

  if (!token || !priceUsd) return null;
  if (liquidityUsd === null || liquidityUsd < MIN_LIQUIDITY || liquidityUsd > MAX_LIQUIDITY) return null;
  if (volume24hUsd === null || volume24hUsd < MIN_VOLUME_24H) return null;
  if (!Number.isFinite(createdAt) || Date.now() - createdAt < MIN_POOL_AGE_MS) return null;
  // Liquid staking tokens (jitoSOL, mSOL, ...) just track SOL: skip anything priced like SOL with a *SOL symbol.
  const ratio = priceUsd / solPrice;
  if (/sol$/i.test(token.attributes.symbol) && ratio > 0.8 && ratio < 1.6) return null;

  // price_change_percentage is for the pool's base token, so it only applies when the card is the base side.
  const priceChange24h = side === "base" ? num(a.price_change_percentage?.h24) : null;

  return {
    mint,
    poolAddress: a.address,
    symbol: token.attributes.symbol,
    name: token.attributes.name,
    imageUrl: token.attributes.image_url && token.attributes.image_url !== "missing.png" ? token.attributes.image_url : null,
    priceUsd,
    liquidityUsd,
    volume24hUsd,
    priceChange24h,
    poolCreatedAt: a.pool_created_at,
    source,
  };
}

async function safePages(fetcher: (p: number) => Promise<PoolListResult>, pages: number[]) {
  const results = await Promise.allSettled(pages.map((p) => fetcher(p)));
  return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}

const FRESH_MAX_AGE_MS = 7 * 24 * 3_600_000;

/** Gather candidates per bucket, in ranking order. */
export async function gatherCandidates(): Promise<Record<Card["source"], Candidate[]>> {
  const solPrice = await solPriceUsd();
  const [trending, trending6h, fresh, volume] = await Promise.all([
    safePages((p) => trendingPools(p, "24h"), [1, 2]),
    safePages((p) => trendingPools(p, "6h"), [1, 2]),
    safePages(newPools, [1, 2, 3]),
    safePages(topVolumePools, [1, 2, 3]),
  ]);
  const collect = (lists: PoolListResult[], source: Card["source"]) =>
    lists.flatMap((l) => l.pools.map((p) => toCandidate(p, l, source, solPrice)).filter((c): c is Candidate => !!c));

  // "Fresh" = pools between 1 and 7 days old (new_pools alone is almost all < 24h), youngest first.
  const freshAge = (c: Candidate) => Date.now() - Date.parse(c.poolCreatedAt ?? "");
  const freshCands = [...collect(fresh, "new"), ...collect(trending6h, "new")]
    .filter((c) => freshAge(c) <= FRESH_MAX_AGE_MS)
    .sort((a, b) => freshAge(a) - freshAge(b));

  return {
    trending: collect(trending, "trending"),
    new: freshCands,
    volume: collect(volume, "volume"),
  };
}

/** Pick 10 cards: 4 trending, 3 new-ish, 3 mid-volume, backfilling from other buckets. */
export function pickDeck(
  buckets: Record<Card["source"], Candidate[]>,
  recentMints: Set<string>,
  size = DECK_SIZE,
): Candidate[] {
  const used = new Set<string>();
  const picked: Candidate[] = [];
  const take = (source: Card["source"], n: number) => {
    for (const c of buckets[source]) {
      if (n <= 0 || picked.length >= size) break;
      if (used.has(c.mint) || recentMints.has(c.mint)) continue;
      used.add(c.mint);
      picked.push(c);
      n--;
    }
  };
  for (const { source, count } of MIX) take(source, count);
  // Backfill: trending -> volume -> new
  for (const source of ["trending", "volume", "new"] as const) take(source, size - picked.length);
  return picked;
}

type DeckRow = {
  position: number;
  mint: string;
  pool_address: string;
  symbol: string | null;
  name: string | null;
  image_url: string | null;
  price_usd: number | null;
  liquidity_usd: number | null;
  volume_24h_usd: number | null;
  market_cap_usd: number | string | null;
  fdv_usd: number | string | null;
  price_change_24h: number | null;
  pool_created_at: string | null;
  source: string | null;
  sparkline: number[] | null;
};

function rowToCard(r: DeckRow): Card {
  return {
    position: r.position,
    mint: r.mint,
    poolAddress: r.pool_address,
    symbol: r.symbol ?? "???",
    name: r.name ?? "",
    imageUrl: r.image_url,
    priceUsd: num(r.price_usd),
    liquidityUsd: num(r.liquidity_usd),
    volume24hUsd: num(r.volume_24h_usd),
    marketCapUsd: num(r.market_cap_usd),
    fdvUsd: num(r.fdv_usd),
    priceChange24h: num(r.price_change_24h),
    poolCreatedAt: r.pool_created_at,
    source: (r.source as Card["source"]) ?? "trending",
    sparkline: Array.isArray(r.sparkline) ? r.sparkline : [],
  };
}

export async function loadDeck(date: string): Promise<Card[]> {
  const { data, error } = await db().from("decks").select("*").eq("deck_date", date).order("position");
  if (error) throw error;
  return (data as DeckRow[]).map(rowToCard);
}

/** Build and store the deck for `date`. Safe to call concurrently: a losing insert fails atomically. */
export async function buildDeck(date: string): Promise<Card[]> {
  const existing = await loadDeck(date);
  if (existing.length > 0) return existing;

  const { data: recent, error: recentErr } = await db()
    .from("decks")
    .select("mint")
    .gte("deck_date", addDays(date, -3))
    .lt("deck_date", date);
  if (recentErr) throw recentErr;
  const recentMints = new Set((recent ?? []).map((r: { mint: string }) => r.mint));

  const picked = pickDeck(await gatherCandidates(), recentMints);
  if (picked.length === 0) throw new Error("No eligible tokens found for today's deck");

  const sparks = await Promise.allSettled(picked.map((c) => poolSparkline(c.poolAddress, c.mint)));
  // Market cap is nice to have: a failed lookup leaves it empty rather than blocking the deck.
  const caps = await tokenCaps(picked.map((c) => c.mint)).catch(() => ({}) as Awaited<ReturnType<typeof tokenCaps>>);
  const rows = picked.map((c, i) => ({
    deck_date: date,
    position: i,
    mint: c.mint,
    pool_address: c.poolAddress,
    symbol: c.symbol,
    name: c.name,
    image_url: c.imageUrl,
    price_usd: c.priceUsd,
    liquidity_usd: c.liquidityUsd,
    volume_24h_usd: c.volume24hUsd,
    market_cap_usd: caps[c.mint]?.marketCapUsd ?? null,
    fdv_usd: caps[c.mint]?.fdvUsd ?? null,
    price_change_24h: c.priceChange24h,
    pool_created_at: c.poolCreatedAt,
    source: c.source,
    sparkline: sparks[i].status === "fulfilled" ? sparks[i].value : [],
  }));

  const { error } = await db().from("decks").insert(rows);
  if (error && error.code !== "23505") throw error; // 23505 = another request built it first
  return loadDeck(date);
}

let inflight: Promise<Card[]> | null = null;
let inflightDate = "";

/** Returns today's deck, building it on demand (deduped within this server instance). */
export async function getOrBuildDeck(date: string): Promise<Card[]> {
  const existing = await loadDeck(date);
  if (existing.length > 0) return existing;
  if (!inflight || inflightDate !== date) {
    inflightDate = date;
    inflight = buildDeck(date).finally(() => {
      inflight = null;
    });
  }
  return inflight;
}
