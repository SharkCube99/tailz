import type { NextRequest } from "next/server";
import { ImageResponse } from "next/og";
import { loadDeck } from "@/lib/deck";
import { age, capStat, pct, usdCompact, usdPrice } from "@/lib/format";
import { deckDate } from "@/lib/time";
import type { Card } from "@/lib/types";

/** Square card image for the blink: token, price, 24h change, sparkline and stats. No mint -> generic Tailz card. */

const SIZE = 800;
const BG = "linear-gradient(160deg, #2e1065 0%, #09090b 65%)";

function sparkPath(points: number[], w: number, h: number): string {
  if (points.length < 2) return "";
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${((i / (points.length - 1)) * w).toFixed(1)},${(h - ((p - min) / span) * h).toFixed(1)}`)
    .join(" ");
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px 18px", borderRadius: 22, background: "rgba(255,255,255,0.07)" }}>
      <div style={{ fontSize: 20, color: "rgba(255,255,255,0.5)", letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 34, marginTop: 4 }}>{value}</div>
    </div>
  );
}

function Generic() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 64, background: BG, color: "white" }}>
      <div style={{ display: "flex", fontSize: 110 }}>
        tail<span style={{ color: "#a78bfa" }}>z</span>
      </div>
      <div style={{ display: "flex", fontSize: 46, marginTop: 20 }}>Swipe the Solana long tail.</div>
      <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.6)", marginTop: 16 }}>
        10 tokens a day · up or down in 24h · calls signed onchain
      </div>
      <div style={{ display: "flex", gap: 18, marginTop: 48 }}>
        <div style={{ display: "flex", padding: "12px 28px", borderRadius: 999, background: "#f43f5e", fontSize: 30 }}>↓ DOWN</div>
        <div style={{ display: "flex", padding: "12px 28px", borderRadius: 999, background: "#10b981", fontSize: 30 }}>↑ UP</div>
      </div>
    </div>
  );
}

function TokenCard({ card, logo }: { card: Card; logo: string | null }) {
  const up = (card.priceChange24h ?? 0) >= 0;
  const color = up ? "#34d399" : "#fb7185";
  const W = 672;
  const H = 210;
  const path = sparkPath(card.sparkline, W, H);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 64, background: BG, color: "white" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} width={92} height={92} style={{ borderRadius: 999 }} alt="" />
          ) : (
            <div style={{ display: "flex", width: 92, height: 92, borderRadius: 999, background: "rgba(167,139,250,0.35)", alignItems: "center", justifyContent: "center", fontSize: 36 }}>
              {card.symbol.slice(0, 2)}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 54 }}>{`$${card.symbol.slice(0, 14)}`}</div>
            <div style={{ fontSize: 26, color: "rgba(255,255,255,0.5)" }}>{card.name.slice(0, 32)}</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 34 }}>
          tail<span style={{ color: "#a78bfa" }}>z</span>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: 34 }}>
        <div style={{ fontSize: 64 }}>{usdPrice(card.priceUsd)}</div>
        <div style={{ fontSize: 34, color }}>{`${pct(card.priceChange24h)} 24h`}</div>
      </div>

      <div style={{ display: "flex", marginTop: 18, height: H }}>
        {path ? (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <path d={path} fill="none" stroke={color} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        ) : null}
      </div>

      <div style={{ display: "flex", gap: 14, marginTop: 30 }}>
        <Stat label={capStat(card).label.toUpperCase()} value={capStat(card).value} />
        <Stat label="LIQUIDITY" value={usdCompact(card.liquidityUsd)} />
        <Stat label="VOL 24H" value={usdCompact(card.volume24hUsd)} />
        <Stat label="POOL AGE" value={age(card.poolCreatedAt)} />
      </div>

      <div style={{ display: "flex", justifyContent: "center", fontSize: 30, marginTop: 30, color: "rgba(255,255,255,0.75)" }}>
        Up or down in the next 24h?
      </div>
    </div>
  );
}

/** Fetch the logo ourselves so a slow or broken image host can't fail the whole render. */
async function logoDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !/^image\/(png|jpe?g|gif|webp)/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 1_000_000) return null;
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get("mint");
  let card: Card | undefined;
  if (mint) {
    try {
      card = (await loadDeck(deckDate())).find((c) => c.mint === mint);
    } catch {
      card = undefined;
    }
  }
  const logo = card ? await logoDataUrl(card.imageUrl) : null;
  return new ImageResponse(card ? <TokenCard card={card} logo={logo} /> : <Generic />, {
    width: SIZE,
    height: SIZE,
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
  });
}
