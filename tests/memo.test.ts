import { describe, expect, it } from "vitest";
import { Keypair } from "@solana/web3.js";
import {
  buildLockInTx,
  callMemo,
  estimateComputeUnits,
  headerMemo,
  MAX_TX_BYTES,
  MEMO_PROGRAM_ID,
  parseMemos,
  txSize,
  type MemoCall,
} from "@/lib/memo";

const mint = () => Keypair.generate().publicKey.toBase58();

function memosOf(calls: MemoCall[], deckDate = "2026-12-12") {
  const tx = buildLockInTx(Keypair.generate().publicKey, deckDate, calls);
  tx.recentBlockhash = Keypair.generate().publicKey.toBase58();
  const memos = tx.instructions
    .filter((ix) => ix.programId.equals(MEMO_PROGRAM_ID))
    .map((ix) => Buffer.from(ix.data).toString("utf8"));
  return { tx, memos };
}

const tenCalls: MemoCall[] = Array.from({ length: 10 }, (_, i) => ({ mint: mint(), direction: i % 2 ? "DOWN" : "UP" }));

describe("lock-in memo transaction", () => {
  it("fits 10 calls well under the 1232-byte limit", () => {
    const { tx } = memosOf(tenCalls);
    expect(txSize(tx)).toBeLessThan(MAX_TX_BYTES - 300);
  });

  it("writes a header then one memo per call", () => {
    const { memos } = memosOf(tenCalls);
    expect(memos[0]).toBe("tailz:v1|2026-12-12");
    expect(memos[1]).toBe(`${tenCalls[0].mint}|U`);
    expect(memos[2]).toBe(`${tenCalls[1].mint}|D`);
    expect(memos).toHaveLength(11);
  });

  it("round-trips through parseMemos", () => {
    const { memos } = memosOf(tenCalls);
    expect(parseMemos(memos)).toEqual({ deckDate: "2026-12-12", calls: tenCalls });
  });

  it("budgets enough compute for 10 memos (measured 189,130 CU on mainnet, Dec 2026)", () => {
    const units = estimateComputeUnits([headerMemo("2026-12-12"), ...tenCalls.map(callMemo)]);
    expect(units).toBeGreaterThan(189_130 * 1.2);
    expect(units).toBeLessThan(400_000);
  });

  it("rejects 0 or more than 10 calls when building", () => {
    expect(() => buildLockInTx(Keypair.generate().publicKey, "2026-12-12", [])).toThrow();
    const eleven = [...tenCalls, { mint: mint(), direction: "UP" as const }];
    expect(() => buildLockInTx(Keypair.generate().publicKey, "2026-12-12", eleven)).toThrow();
  });
});

describe("parseMemos", () => {
  const { memos } = memosOf(tenCalls.slice(0, 2));

  it("strips an RPC length prefix", () => {
    expect(parseMemos([`[19] ${memos[0]}`, `[46] ${memos[1]}`]).calls).toHaveLength(1);
  });
  it("requires the header", () => expect(() => parseMemos([memos[1]])).toThrow(/header/));
  it("requires at least one call", () => expect(() => parseMemos([memos[0]])).toThrow(/No calls/));
  it("rejects duplicate tokens", () => expect(() => parseMemos([memos[0], memos[1], memos[1]])).toThrow(/Duplicate/));
  it("rejects a bad direction", () =>
    expect(() => parseMemos([memos[0], `${tenCalls[0].mint}|X`])).toThrow(/Bad call/));
  it("rejects a bad mint", () => expect(() => parseMemos([memos[0], "not-a-mint|U"])).toThrow(/Bad call/));
  it("rejects a bad date", () => expect(() => parseMemos(["tailz:v1|12-12-2026", memos[1]])).toThrow(/date/));
  it("rejects more than 10 calls", () => {
    const many = Array.from({ length: 11 }, () => `${mint()}|U`);
    expect(() => parseMemos([memos[0], ...many])).toThrow(/Too many/);
  });
});
