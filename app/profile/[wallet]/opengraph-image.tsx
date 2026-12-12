import { ImageResponse } from "next/og";
import { isWallet } from "@/lib/api";
import { shortAddr } from "@/lib/format";
import { getProfile } from "@/lib/profile";
import type { Profile } from "@/lib/types";

export const alt = "Tailz Alpha Score card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Stats change as calls settle; render on request.
export const dynamic = "force-dynamic";

const VIOLET = "#a78bfa";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        padding: "22px 30px",
        borderRadius: 28,
        background: "rgba(255,255,255,0.06)",
        minWidth: 220,
      }}
    >
      <div style={{ fontSize: 24, color: "rgba(255,255,255,0.5)", letterSpacing: 2 }}>{label}</div>
      <div style={{ fontSize: 56, fontWeight: 800, color: "white", marginTop: 4 }}>{value}</div>
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params;
  const valid = isWallet(wallet);
  let p: Profile | null = null;
  if (valid) {
    try {
      p = await getProfile(wallet);
    } catch {
      p = null;
    }
  }
  const wins = p?.wins ?? 0;
  const losses = p?.losses ?? 0;
  const settled = wins + losses;
  const best = p?.bestCall;
  const bestText =
    best && best.tokenReturn !== null
      ? `Best call: $${best.symbol} ${best.direction === "UP" ? "up" : "down"} ${best.tokenReturn >= 0 ? "+" : ""}${(best.tokenReturn * 100).toFixed(1)}%`
      : settled === 0
        ? "Calls settle 24h after lock-in"
        : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #2e1065 0%, #09090b 60%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 56, fontWeight: 900 }}>
            tail<span style={{ color: VIOLET }}>z</span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              padding: "10px 24px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.75)",
            }}
          >
            {valid ? shortAddr(wallet) : "Solana"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, letterSpacing: 6, color: "rgba(255,255,255,0.55)" }}>ALPHA SCORE</div>
          <div style={{ fontSize: 180, fontWeight: 900, lineHeight: 1 }}>{String(p?.totalPoints ?? 0)}</div>
        </div>

        <div style={{ display: "flex", gap: 24 }}>
          <Stat label="WIN RATE" value={settled ? `${Math.round((wins / settled) * 100)}%` : "-"} />
          <Stat label="W / L" value={`${wins} / ${losses}`} />
          <Stat label="STREAK" value={`${p?.currentStreak ?? 0}`} />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "rgba(255,255,255,0.6)" }}>
          <div style={{ display: "flex", color: "#6ee7b7" }}>{bestText}</div>
          <div style={{ display: "flex" }}>Up or down in 24h · tailz</div>
        </div>
      </div>
    ),
    size,
  );
}
