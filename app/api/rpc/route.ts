import { siteUrl } from "@/lib/site";

/**
 * Same-origin Solana JSON-RPC proxy for the browser.
 * The Helius key stays on the server (it's never shipped in the JS bundle), localhost dev works,
 * and only the handful of methods the wallet flow needs are forwarded.
 */

const ALLOWED = new Set([
  "getLatestBlockhash",
  "isBlockhashValid",
  "getBlockHeight",
  "getSlot",
  "getSignatureStatuses",
  "sendTransaction",
  "simulateTransaction",
  "getFeeForMessage",
  "getRecentPrioritizationFees",
  "getBalance",
  "getAccountInfo",
  "getMinimumBalanceForRentExemption",
  "getGenesisHash",
  "getVersion",
  "getEpochInfo",
]);
const MAX_BODY = 64 * 1024;
const MAX_BATCH = 10;

// Best-effort per-IP limit (per serverless instance).
const WINDOW_MS = 60_000;
const LIMIT = 120;
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > LIMIT;
}

type RpcReq = { jsonrpc?: string; id?: unknown; method?: unknown; params?: unknown };

function rpcError(id: unknown, code: number, message: string, status = 400) {
  return Response.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status });
}

export async function POST(req: Request) {
  const url = process.env.RPC_URL?.trim();
  if (!url) return rpcError(null, -32603, "RPC not configured", 500);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited(ip)) return rpcError(null, -32005, "Too many requests", 429);

  const text = await req.text();
  if (text.length > MAX_BODY) return rpcError(null, -32600, "Request too large", 413);
  let body: RpcReq | RpcReq[];
  try {
    body = JSON.parse(text);
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  const calls = Array.isArray(body) ? body : [body];
  if (calls.length === 0 || calls.length > MAX_BATCH) return rpcError(null, -32600, "Bad batch size");
  const bad = calls.find((c) => typeof c?.method !== "string" || !ALLOWED.has(c.method));
  if (bad) return rpcError(bad?.id, -32601, `Method not allowed: ${String(bad?.method)}`, 403);

  const upstream = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      // The key is restricted to the app's domain; present it from the server.
      Origin: process.env.RPC_ORIGIN?.trim() || siteUrl(),
    },
    body: text,
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!upstream) return rpcError(null, -32603, "Upstream RPC unreachable", 502);

  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "cache-control": "no-store" },
  });
}
