import "server-only";
import { PublicKey } from "@solana/web3.js";

export function json(data: unknown, init?: number | ResponseInit) {
  const opts = typeof init === "number" ? { status: init } : init;
  return Response.json(data, { ...opts, headers: { "cache-control": "no-store", ...(opts?.headers ?? {}) } });
}

export function errorJson(e: unknown, status = 500) {
  const message = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "error";
  console.error("[api]", message);
  return json({ error: message }, status);
}

export function isWallet(w: string | null | undefined): w is string {
  if (!w || w.length < 32 || w.length > 44) return false;
  try {
    return PublicKey.isOnCurve(new PublicKey(w).toBytes());
  } catch {
    return false;
  }
}

/** Cron routes: Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export function isCronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}
