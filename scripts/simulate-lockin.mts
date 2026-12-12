// Dev tool: simulate a lock-in tx for a wallet against the configured RPC (no signature needed).
// Usage: npx tsx scripts/simulate-lockin.mts <wallet>
import { readFileSync } from "node:fs";
import { Connection, PublicKey } from "@solana/web3.js";
import { buildLockInTx, callMemo, estimateComputeUnits, headerMemo } from "../lib/memo";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const i = l.indexOf("=");
  if (/^[A-Z_]+=/.test(l)) process.env[l.slice(0, i)] = l.slice(i + 1).trim();
}
const wallet = new PublicKey(process.argv[2]);
const conn = new Connection(process.env.RPC_URL!, {
  commitment: "confirmed",
  // The RPC key is domain-restricted; present the app's origin.
  httpHeaders: { Origin: process.env.RPC_ORIGIN || "https://tailz-mauve.vercel.app" },
});
const bal = await conn.getBalance(wallet);
console.log("balance (SOL):", bal / 1e9);
const res = await fetch(`http://localhost:3000/api/deck`).then((r) => r.json());
const calls = res.cards.map((c: { mint: string }, i: number) => ({ mint: c.mint, direction: i % 2 ? "DOWN" : "UP" }));
const blockhash = (await conn.getLatestBlockhash()).blockhash;
const estimate = estimateComputeUnits([headerMemo(res.deckDate), ...calls.map(callMemo)]);
for (const [label, units] of [["measure (1.4M limit)", 1_400_000], ["app estimate", estimate]] as const) {
  const tx = buildLockInTx(wallet, res.deckDate, calls, units);
  tx.recentBlockhash = blockhash;
  const sim = await conn.simulateTransaction(tx);
  console.log(`${label}: limit=${units} err=${JSON.stringify(sim.value.err)} consumed=${sim.value.unitsConsumed}`);
}
