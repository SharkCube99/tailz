"use client";

import { useCallback, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { Connection } from "@solana/web3.js";
import { buildLockInTx, MAX_TX_BYTES, txSize } from "@/lib/memo";
import type { Card, Direction, Sentiment } from "@/lib/types";
import { CrowdBar } from "./Crowd";

type Pick = { card: Card; direction: Direction };
type Stage = "idle" | "signing" | "confirming" | "submitting" | "error";

const STAGE_LABEL: Record<Stage, string> = {
  idle: "Lock in my calls",
  signing: "Approve in your wallet…",
  confirming: "Landing onchain…",
  submitting: "Recording your calls…",
  error: "Try again",
};

function pendingKey(deckDate: string) {
  return `tailz:pending:${deckDate}`;
}

/**
 * Polls the signature status instead of using a websocket subscription (the browser talks to the
 * RPC through our /api/rpc proxy, which is plain HTTP). Gives up once the blockhash has expired.
 */
async function waitForConfirmation(connection: Connection, signature: string, lastValidBlockHeight: number) {
  for (let i = 0; ; i++) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const st = value[0];
    if (st?.err) throw new Error("Transaction failed onchain");
    if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") return;
    if (i % 5 === 4 && (await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) {
      throw new Error("Transaction expired before landing. Please try again.");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function submit(signature: string, wallet: string): Promise<void> {
  // The server retries the RPC itself; retry here only for "not found yet".
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch("/api/calls/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signature, wallet }),
    });
    if (res.ok || res.status === 409) return; // 409 = already recorded, which is fine
    const body = await res.json().catch(() => ({}));
    if (res.status !== 404 || attempt === 2) throw new Error(body.error || `Submit failed (${res.status})`);
    await new Promise((r) => setTimeout(r, 3000));
  }
}

function friendly(e: unknown): string {
  // Wallet adapter errors wrap the wallet's own error; its message is the useful part.
  const inner = (e as { error?: { message?: string } })?.error?.message;
  const outer = e instanceof Error ? e.message : String(e);
  const msg = inner && inner !== outer ? `${outer}: ${inner}` : outer;
  console.error("[lock-in]", e);
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled the signature. Your swipes are still saved.";
  if (/insufficient|0x1\b|debit an account/i.test(msg)) return "Your wallet needs a little SOL (about 0.00001) for the network fee.";
  if (/block height exceeded|expired/i.test(msg)) return "The network was slow and the transaction expired. Try again.";
  return msg;
}

export function LockInBar({
  deckDate,
  picks,
  sentiment,
  onLocked,
}: {
  deckDate: string;
  picks: Pick[];
  sentiment: Record<string, Sentiment>;
  onLocked: (signature: string) => void;
}) {
  const { publicKey, sendTransaction, connected } = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  // A signed-but-unrecorded lock-in, remembered per wallet so another wallet is never blocked by it.
  const [pendingSaved, setPendingSaved] = useState<{ sig: string; wallet: string } | null>(() => {
    try {
      return typeof window !== "undefined" ? JSON.parse(localStorage.getItem(pendingKey(deckDate)) || "null") : null;
    } catch {
      return null;
    }
  });
  const pending = pendingSaved && publicKey && pendingSaved.wallet === publicKey.toBase58() ? pendingSaved.sig : null;

  const finish = useCallback(
    (signature: string) => {
      localStorage.removeItem(pendingKey(deckDate));
      localStorage.removeItem(`tailz:picks:${deckDate}`);
      setPendingSaved(null);
      setStage("idle");
      onLocked(signature);
    },
    [deckDate, onLocked],
  );

  const retrySubmit = useCallback(async () => {
    if (!pending || !publicKey) return;
    setError(null);
    setStage("submitting");
    try {
      await submit(pending, publicKey.toBase58());
      finish(pending);
    } catch (e) {
      setStage("error");
      setError(friendly(e));
    }
  }, [pending, publicKey, finish]);

  async function lockIn() {
    if (!publicKey) return setVisible(true);
    if (pending) return retrySubmit();
    setError(null);
    try {
      const tx = buildLockInTx(
        publicKey,
        deckDate,
        picks.map((p) => ({ mint: p.card.mint, direction: p.direction })),
      );
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      const size = txSize(tx);
      if (size > MAX_TX_BYTES) throw new Error(`Transaction too large (${size} bytes)`);

      setStage("signing");
      const signature = await sendTransaction(tx, connection, { maxRetries: 5 });
      const saved = { sig: signature, wallet: publicKey.toBase58() };
      localStorage.setItem(pendingKey(deckDate), JSON.stringify(saved));
      setPendingSaved(saved);

      setStage("confirming");
      await waitForConfirmation(connection, signature, lastValidBlockHeight);

      setStage("submitting");
      await submit(signature, publicKey.toBase58());
      finish(signature);
    } catch (e) {
      setStage("error");
      setError(friendly(e));
    }
  }

  const busy = stage === "signing" || stage === "confirming" || stage === "submitting";

  return (
    <div className="mt-2 w-full rounded-3xl border border-white/10 bg-zinc-900 p-5">
      <p className="text-center text-lg font-black">Your calls</p>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {picks.map(({ card, direction }) => (
          <li key={card.mint} className="rounded-xl bg-white/5 px-3 py-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-bold">${card.symbol}</span>
              <span className={`shrink-0 ${direction === "UP" ? "text-emerald-400" : "text-rose-400"}`}>
                {direction === "UP" ? "↑ up" : "↓ down"}
              </span>
            </div>
            <CrowdBar s={sentiment[card.mint]} className="mt-1" />
          </li>
        ))}
      </ul>
      <button
        onClick={lockIn}
        disabled={busy}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-violet-500 py-3.5 text-lg font-black transition hover:bg-violet-400 active:scale-[0.98] disabled:opacity-70"
      >
        {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
        {!connected ? "Connect wallet to lock in" : pending && !busy ? "Finish recording my calls" : STAGE_LABEL[stage]}
      </button>
      {error && <p className="mt-3 text-center text-sm text-rose-300">{error}</p>}
      <p className="mt-2 text-center text-xs text-white/40">
        One signature writes all {picks.length} calls onchain (Solana Memo). Network fee ≈ 0.00001 SOL. No edits after
        signing.
      </p>
    </div>
  );
}
