import "server-only";

/**
 * Typed CoinGecko Pro client (onchain / GeckoTerminal endpoints + simple price).
 * Server only: the API key must never reach the browser.
 */

const BASE = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";
export const NETWORK = "solana";

// ---------- tiny TTL cache + retry ----------

type CacheEntry = { at: number; ttl: number; value: unknown };
const cache = new Map<string, CacheEntry>();

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export class CoinGeckoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function cg<T>(path: string, ttlMs: number): Promise<T> {
  const key = process.env.COINGECKO_API_KEY?.trim();
  if (!key) throw new CoinGeckoError(500, "COINGECKO_API_KEY is not set");

  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.value as T;

  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}`, {
        headers: { "x-cg-pro-api-key": key, accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new CoinGeckoError(res.status, `CoinGecko ${res.status} on ${path.split("?")[0]}`);
        await sleep(500 * 2 ** attempt + Math.random() * 250);
        continue;
      }
      if (!res.ok) {
        throw new CoinGeckoError(res.status, `CoinGecko ${res.status} on ${path.split("?")[0]}`);
      }
      const value = (await res.json()) as T;
      cache.set(path, { at: Date.now(), ttl: ttlMs, value });
      return value;
    } catch (e) {
      if (e instanceof CoinGeckoError && e.status < 500 && e.status !== 429) throw e;
      lastErr = e;
      await sleep(500 * 2 ** attempt);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("CoinGecko request failed");
}

const LIST_TTL = 60_000;
const PRICE_TTL = 30_000;

// ---------- response types (only the fields we use) ----------

export type Pool = {
  id: string;
  type: "pool";
  attributes: {
    address: string;
    name: string;
    pool_created_at: string | null;
    base_token_price_usd: string | null;
    quote_token_price_usd: string | null;
    reserve_in_usd: string | null;
    volume_usd: { h24: string | null };
    price_change_percentage: { h24: string | null };
  };
  relationships: {
    base_token: { data: { id: string } };
    quote_token: { data: { id: string } };
  };
};

export type IncludedToken = {
  id: string;
  type: "token";
  attributes: {
    address: string;
    name: string;
    symbol: string;
    image_url: string | null;
    coingecko_coin_id: string | null;
  };
};

type PoolList = { data: Pool[]; included?: (IncludedToken | { type: string; id: string })[] };

export type PoolListResult = { pools: Pool[]; tokens: Map<string, IncludedToken> };

function toResult(json: PoolList): PoolListResult {
  const tokens = new Map<string, IncludedToken>();
  for (const inc of json.included ?? []) {
    if (inc.type === "token") tokens.set(inc.id, inc as IncludedToken);
  }
  return { pools: json.data ?? [], tokens };
}

// ---------- endpoints ----------

export async function trendingPools(page = 1, duration: "1h" | "6h" | "24h" = "24h"): Promise<PoolListResult> {
  return toResult(
    await cg<PoolList>(
      `/onchain/networks/${NETWORK}/trending_pools?include=base_token,quote_token&duration=${duration}&page=${page}`,
      LIST_TTL,
    ),
  );
}

export async function newPools(page = 1): Promise<PoolListResult> {
  return toResult(
    await cg<PoolList>(`/onchain/networks/${NETWORK}/new_pools?include=base_token,quote_token&page=${page}`, LIST_TTL),
  );
}

export async function topVolumePools(page = 1): Promise<PoolListResult> {
  return toResult(
    await cg<PoolList>(
      `/onchain/networks/${NETWORK}/pools?include=base_token,quote_token&sort=h24_volume_usd_desc&page=${page}`,
      LIST_TTL,
    ),
  );
}

export type TokenPrices = Record<string, { priceUsd: number | null; reserveUsd: number | null }>;

/** Batch onchain token prices (max 100 addresses per call on Analyst). Includes total reserve for rug checks. */
export async function tokenPrices(mints: string[]): Promise<TokenPrices> {
  const out: TokenPrices = {};
  const unique = [...new Set(mints)];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const json = await cg<{
      data: {
        attributes: {
          token_prices: Record<string, string | null>;
          total_reserve_in_usd?: Record<string, string | null>;
        };
      };
    }>(
      `/onchain/simple/networks/${NETWORK}/token_price/${chunk.join(",")}?include_total_reserve_in_usd=true`,
      PRICE_TTL,
    );
    const prices = json.data?.attributes?.token_prices ?? {};
    const reserves = json.data?.attributes?.total_reserve_in_usd ?? {};
    // Response keys may differ in case from the request; match case-insensitively.
    const lower = (o: Record<string, string | null>) =>
      Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]));
    const p = lower(prices);
    const r = lower(reserves);
    for (const mint of chunk) {
      out[mint] = { priceUsd: num(p[mint.toLowerCase()]), reserveUsd: num(r[mint.toLowerCase()]) };
    }
  }
  return out;
}

export type TokenCaps = Record<string, { marketCapUsd: number | null; fdvUsd: number | null }>;

/** Market cap and FDV per token (tokens/multi takes up to 30 addresses per call). */
export async function tokenCaps(mints: string[]): Promise<TokenCaps> {
  const out: TokenCaps = {};
  const unique = [...new Set(mints)];
  for (let i = 0; i < unique.length; i += 30) {
    const chunk = unique.slice(i, i + 30);
    const json = await cg<{
      data?: { attributes: { address: string; market_cap_usd: string | null; fdv_usd: string | null } }[];
    }>(`/onchain/networks/${NETWORK}/tokens/multi/${chunk.join(",")}`, LIST_TTL);
    for (const t of json.data ?? []) {
      out[t.attributes.address] = { marketCapUsd: num(t.attributes.market_cap_usd), fdvUsd: num(t.attributes.fdv_usd) };
    }
  }
  return out;
}

export async function solPriceUsd(): Promise<number> {
  const json = await cg<{ solana?: { usd?: number } }>(`/simple/price?ids=solana&vs_currencies=usd`, PRICE_TTL);
  const p = json.solana?.usd;
  if (!p) throw new CoinGeckoError(502, "SOL price unavailable");
  return p;
}

/** Hourly closes for the last 24h, oldest first, priced in the given token of the pool. */
export async function poolSparkline(poolAddress: string, tokenAddress: string): Promise<number[]> {
  const json = await cg<{ data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } } }>(
    `/onchain/networks/${NETWORK}/pools/${poolAddress}/ohlcv/hour?aggregate=1&limit=24&currency=usd&token=${tokenAddress}`,
    LIST_TTL,
  );
  const list = json.data?.attributes?.ohlcv_list ?? [];
  return list
    .slice()
    .sort((a, b) => a[0] - b[0])
    .map((c) => c[4]);
}

export function num(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** "solana_<address>" -> "<address>" */
export function addressFromId(id: string): string {
  const i = id.indexOf("_");
  return i === -1 ? id : id.slice(i + 1);
}
