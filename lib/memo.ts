import { Buffer } from "buffer";
import { ComputeBudgetProgram, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { Direction } from "./types";

/**
 * Onchain format (one transaction per deck, see PLAN.md "Changes to the PDF plan" #2):
 *   header memo: tailz:v1|<deckDate>
 *   call memo:   <tokenMint>|U   or   <tokenMint>|D
 * The client's price and timestamp are not written: the server snapshots prices itself
 * and uses the transaction's blockTime.
 */
export const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const MEMO_PREFIX = "tailz:v1";
export const MAX_CALLS_PER_TX = 10;
/** Solana's max serialized transaction size. */
export const MAX_TX_BYTES = 1232;

export type MemoCall = { mint: string; direction: Direction };

export function headerMemo(deckDate: string) {
  return `${MEMO_PREFIX}|${deckDate}`;
}

export function callMemo(c: MemoCall) {
  return `${c.mint}|${c.direction === "UP" ? "U" : "D"}`;
}

function memoIx(text: string): TransactionInstruction {
  return new TransactionInstruction({ programId: MEMO_PROGRAM_ID, keys: [], data: Buffer.from(text, "utf8") });
}

/**
 * Compute budget for the memos. The Memo program's cost grows with memo length
 * (measured on mainnet: ~18k CU for a 46-byte call memo, ~8k for the header), so budget per byte with headroom.
 */
export const CU_PER_MEMO_BYTE = 500;
export const CU_BASE = 10_000;

export function estimateComputeUnits(memos: string[]): number {
  const bytes = memos.reduce((n, m) => n + Buffer.byteLength(m, "utf8"), 0);
  return Math.min(1_400_000, CU_BASE + bytes * CU_PER_MEMO_BYTE);
}

/** Builds the unsigned lock-in transaction. Caller sets recentBlockhash before signing. */
export function buildLockInTx(
  payer: PublicKey,
  deckDate: string,
  calls: MemoCall[],
  computeUnits?: number,
): Transaction {
  if (calls.length === 0 || calls.length > MAX_CALLS_PER_TX) throw new Error(`Expected 1-${MAX_CALLS_PER_TX} calls`);
  const memos = [headerMemo(deckDate), ...calls.map(callMemo)];
  const tx = new Transaction({ feePayer: payer });
  tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnits ?? estimateComputeUnits(memos) }));
  // Small priority fee so the tx lands promptly on mainnet (~0.000003 SOL extra at the full budget).
  tx.add(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 10_000 }));
  for (const m of memos) tx.add(memoIx(m));
  return tx;
}

/** Serialized size check before asking the wallet to sign (signature bytes included). */
export function txSize(tx: Transaction): number {
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).length;
}

export type ParsedMemos = { deckDate: string; calls: MemoCall[] };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/**
 * Parses the memo strings of a transaction, in instruction order.
 * Some RPCs prefix memo logs with "[len] "; strip that if present.
 */
export function parseMemos(memos: string[]): ParsedMemos {
  const clean = memos.map((m) => m.replace(/^\[\d+\]\s*/, "").trim());
  const headerIdx = clean.findIndex((m) => m.startsWith(`${MEMO_PREFIX}|`));
  if (headerIdx === -1) throw new Error("No tailz header memo in transaction");
  const deckDate = clean[headerIdx].slice(MEMO_PREFIX.length + 1);
  if (!DATE_RE.test(deckDate)) throw new Error("Bad deck date in header memo");

  const calls: MemoCall[] = [];
  const seen = new Set<string>();
  for (const m of clean.slice(headerIdx + 1)) {
    const [mint, dir, ...rest] = m.split("|");
    if (rest.length || !MINT_RE.test(mint ?? "") || (dir !== "U" && dir !== "D")) {
      throw new Error(`Bad call memo: ${m.slice(0, 80)}`);
    }
    if (seen.has(mint)) throw new Error(`Duplicate call for ${mint}`);
    seen.add(mint);
    calls.push({ mint, direction: dir === "U" ? "UP" : "DOWN" });
  }
  if (calls.length === 0) throw new Error("No calls in transaction");
  if (calls.length > MAX_CALLS_PER_TX) throw new Error("Too many calls in transaction");
  return { deckDate, calls };
}
