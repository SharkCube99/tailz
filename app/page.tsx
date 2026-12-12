"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { CardStack } from "@/components/CardStack";
import { LockInBar } from "@/components/LockInBar";
import { txUrl } from "@/lib/explorer";
import type { Card, DeckResponse, Direction } from "@/lib/types";

type Pick = { card: Card; direction: Direction };

export default function PlayPage() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58();
  const [deck, setDeck] = useState<DeckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [lockedSig, setLockedSig] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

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
  }, [wallet, reload]);

  const open = useMemo(() => (deck ? deck.cards.filter((c) => !deck.called[c.mint]) : []), [deck]);
  const onComplete = useCallback((p: Pick[] | null) => setPicks(p), []);
  const onLocked = useCallback((sig: string) => {
    setLockedSig(sig);
    setPicks(null);
    setReload((n) => n + 1);
  }, []);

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
        {lockedSig && (
          <a
            href={txUrl(lockedSig)}
            target="_blank"
            rel="noreferrer"
            className="mt-4 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-300"
          >
            ✓ Signed onchain · view on Solscan ↗
          </a>
        )}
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
        <details className="mx-auto mt-2 max-w-sm text-left text-xs text-white/60">
          <summary className="cursor-pointer text-center text-violet-300">How it works</summary>
          <div className="mt-2 space-y-1.5 rounded-2xl bg-white/5 p-3 leading-relaxed">
            <p>
              For each token, guess whether its price will <b>change more than SOL&apos;s</b> over the next 24 hours.
              Swipe <b className="text-emerald-300">right</b> if it will do better, <b className="text-rose-300">left</b>{" "}
              if it will do worse.
            </p>
            <p>
              Example: the token goes <b>+8%</b> and SOL goes <b>+3%</b> → right wins. SOL falls 5% and the token falls
              only 2% → right still wins, because it did better than SOL.
            </p>
            <p>
              Lock in all 10 with one wallet signature. After 24h we compare prices from CoinGecko: +10 points per correct
              call, more for streaks and tiny tokens.
            </p>
          </div>
        </details>
      </div>

      <CardStack deckDate={deck.deckDate} cards={open} onComplete={onComplete} />
      {picks && <LockInBar deckDate={deck.deckDate} picks={picks} onLocked={onLocked} />}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">{children}</div>;
}
