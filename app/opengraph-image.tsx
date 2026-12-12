import { ImageResponse } from "next/og";

export const alt = "Tailz: swipe the Solana long tail";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const pill = { display: "flex", padding: "14px 32px", borderRadius: 999, fontSize: 32, fontWeight: 800 } as const;

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #2e1065 0%, #09090b 60%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 120, fontWeight: 900 }}>
          tail<span style={{ color: "#a78bfa" }}>z</span>
        </div>
        <div style={{ display: "flex", fontSize: 56, fontWeight: 800, marginTop: 24 }}>Swipe the Solana long tail.</div>
        <div style={{ display: "flex", fontSize: 34, color: "rgba(255,255,255,0.65)", marginTop: 20 }}>
          10 tokens a day · right if up, left if down in 24h · one onchain signature
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 56 }}>
          <div style={{ ...pill, background: "#f43f5e" }}>← DOWN</div>
          <div style={{ ...pill, background: "#10b981" }}>UP →</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.45)", marginTop: 48 }}>
          Live data from CoinGecko · Game only, no money staked
        </div>
      </div>
    ),
    size,
  );
}
