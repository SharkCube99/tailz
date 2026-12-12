"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { CardStack } from "@/components/CardStack";
import type { Card, DeckResponse, Direction } from "@/lib/types";

type Pick = { card: Card; direction: Direction };

export default function PlayPage() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58();
  const [deck, setDeck] = useState<DeckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/deck${wallet ? `?wallet=${wallet}` : ""}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
        return body as DeckResponse;
      })
      .then((d) => {
        if (cancelled) return;
        setError(null);
        setDeck(d);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [wallet]);

  const open = useMemo(() => (deck ? deck.cards.filter((c) => !deck.called[c.mint]) : []), [deck]);
  const onComplete = useCallback((p: Pick[] | null) => setPicks(p), []);

  if (error) {
    return (
      <Centered>
        <p className="text-lg font-bold">Couldn&apos;t load today&apos;s deck</p>
        <p className="mt-2 text-sm text-white/50">{error}</p>
      </Centered>
    );
  }
  if (!deck) {
    return (
      <Centered>
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-violet-400" />
        <p className="mt-4 text-sm text-white/50">Digging through the long tail…</p>
      </Centered>
    );
  }
  if (deck.cards.length > 0 && open.length === 0) {
    return (
      <Centered>
        <p className="text-3xl">🔒</p>
        <p className="mt-2 text-xl font-black">You&apos;re locked in for today</p>
        <p className="mt-2 text-sm text-white/50">Calls settle 24h after signing. New deck at 00:00 UTC.</p>
        <Link href="/results" className="mt-6 rounded-full bg-violet-500 px-6 py-3 font-bold">
          See my calls
        </Link>
      </Centered>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center">
      <div className="mb-3 w-full text-center">
        <h1 className="text-sm font-semibold uppercase tracking-[0.2em] text-white/40">Deck · {deck.deckDate}</h1>
      </div>

      <CardStack deckDate={deck.deckDate} cards={open} onComplete={onComplete} />
      {picks && <LockIn picks={picks} connected={!!wallet} />}
    </div>
  );
}

function LockIn({ picks, connected }: { picks: Pick[]; connected: boolean }) {
  return (
    <div className="mt-2 w-full rounded-3xl border border-white/10 bg-zinc-900 p-5">
      <p className="text-center text-lg font-black">Your calls</p>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {picks.map(({ card, direction }) => (
          <li key={card.mint} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm">
            <span className="truncate font-bold">${card.symbol}</span>
            <span className={direction === "UP" ? "text-emerald-400" : "text-rose-400"}>
              {direction === "UP" ? "↑ beats" : "↓ lags"}
            </span>
          </li>
        ))}
      </ul>
      <button
        disabled
        className="mt-4 w-full rounded-full bg-violet-500 py-3.5 text-lg font-black disabled:opacity-50"
        title="Onchain signing is the next build step"
      >
        {connected ? "Lock in my calls" : "Connect wallet to lock in"}
      </button>
      <p className="mt-2 text-center text-xs text-white/40">One signature writes all calls onchain (Solana Memo).</p>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">{children}</div>;
}
