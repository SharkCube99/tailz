import "server-only";
import bs58 from "bs58";
import { Connection, type ParsedInstruction, type PartiallyDecodedInstruction } from "@solana/web3.js";
import { MEMO_PROGRAM_ID, parseMemos, type ParsedMemos } from "./memo";
import { siteUrl } from "./site";
import { deckDate as utcDate } from "./time";

export class VerifyError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let conn: Connection | null = null;
export function serverConnection(): Connection {
  if (conn) return conn;
  const url = (process.env.RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || "").trim();
  if (!url) throw new Error("RPC_URL is not set");
  // The RPC key is restricted to the app's domain (it is also used by browsers), so server calls
  // present that domain as their Origin. Override with RPC_ORIGIN (e.g. for local dev).
  const origin = process.env.RPC_ORIGIN?.trim() || siteUrl();
  conn = new Connection(url, { commitment: "confirmed", httpHeaders: { Origin: origin } });
  return conn;
}

const SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export type VerifiedLockIn = ParsedMemos & { blockTime: Date; signature: string };

/**
 * Fetches a lock-in transaction from the chain and checks everything the server relies on:
 * it succeeded, `wallet` signed and paid for it, the memos parse, and its blockTime falls on the deck day.
 * Deck membership and duplicates are checked by the caller against the database.
 */
export async function verifyLockIn(signature: string, wallet: string): Promise<VerifiedLockIn> {
  if (!SIG_RE.test(signature)) throw new VerifyError(400, "Invalid signature");

  // The client confirms before posting, but RPC nodes can lag a little: retry briefly.
  let tx = null;
  for (let i = 0; i < 8 && !tx; i++) {
    tx = await serverConnection().getParsedTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (!tx) await sleep(1500);
  }
  if (!tx) throw new VerifyError(404, "Transaction not found on chain yet. Try again in a few seconds.");
  if (tx.meta?.err) throw new VerifyError(400, "Transaction failed onchain");

  const payer = tx.transaction.message.accountKeys[0];
  if (!payer?.signer || payer.pubkey.toBase58() !== wallet) {
    throw new VerifyError(403, "Transaction was not signed by this wallet");
  }

  // Wallets may add their own instructions (e.g. compute budget, guards): only memo instructions count.
  const memos: string[] = [];
  for (const ix of tx.transaction.message.instructions as (ParsedInstruction | PartiallyDecodedInstruction)[]) {
    if (!ix.programId.equals(MEMO_PROGRAM_ID)) continue;
    if ("parsed" in ix && typeof ix.parsed === "string") memos.push(ix.parsed);
    else if ("data" in ix) memos.push(Buffer.from(bs58.decode(ix.data)).toString("utf8"));
  }

  let parsed: ParsedMemos;
  try {
    parsed = parseMemos(memos);
  } catch (e) {
    throw new VerifyError(400, (e as Error).message);
  }

  if (!tx.blockTime) throw new VerifyError(400, "Transaction has no block time");
  const blockTime = new Date(tx.blockTime * 1000);
  if (utcDate(blockTime) !== parsed.deckDate) {
    throw new VerifyError(400, `Transaction landed on ${utcDate(blockTime)} UTC, outside deck day ${parsed.deckDate}`);
  }

  return { ...parsed, blockTime, signature };
}
