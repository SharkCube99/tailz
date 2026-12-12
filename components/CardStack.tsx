"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { Card, Direction } from "@/lib/types";
import { SwipeCard } from "./SwipeCard";

type Picks = Record<string, Direction>;

function storageKey(deckDate: string) {
  return `tailz:picks:${deckDate}`;
}

function restore(deckDate: string, cards: Card[]): { picks: Picks; order: string[] } {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(storageKey(deckDate)) : null;
    if (raw) {
      const saved = JSON.parse(raw) as { picks: Picks; order: string[] };
      const valid = new Set(cards.map((c) => c.mint));
      const order = saved.order.filter((m) => valid.has(m) && saved.picks[m]);
      return { picks: Object.fromEntries(order.map((m) => [m, saved.picks[m]])), order };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { picks: {}, order: [] };
}

export function CardStack({
  deckDate,
  cards,
  onComplete,
}: {
  deckDate: string;
  cards: Card[];
  /** Called with picks in deck order whenever every card has a pick. */
  onComplete: (picks: { card: Card; direction: Direction }[] | null) => void;
}) {
  // Swipes are queued locally (restored on reload) until they are signed.
  const [{ picks, order }, setState] = useState<{ picks: Picks; order: string[] }>(() => restore(deckDate, cards));
  const [lastDir, setLastDir] = useState<Direction>("UP");

  useEffect(() => {
    localStorage.setItem(storageKey(deckDate), JSON.stringify({ picks, order }));
  }, [picks, order, deckDate]);

  const remaining = useMemo(() => cards.filter((c) => !picks[c.mint]), [cards, picks]);
  const top = remaining[0];

  useEffect(() => {
    onComplete(remaining.length === 0 ? cards.map((card) => ({ card, direction: picks[card.mint] })) : null);
  }, [remaining.length, cards, picks, onComplete]);

  const swipe = useCallback(
    (dir: Direction) => {
      if (!top) return;
      setLastDir(dir);
      setState((s) => ({ picks: { ...s.picks, [top.mint]: dir }, order: [...s.order, top.mint] }));
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(12);
    },
    [top],
  );

  const undo = useCallback(() => {
    setState((s) => {
      const last = s.order[s.order.length - 1];
      if (!last) return s;
      const picks = { ...s.picks };
      delete picks[last];
      return { picks, order: s.order.slice(0, -1) };
    });
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") swipe("UP");
      else if (e.key === "ArrowLeft") swipe("DOWN");
      else if ((e.key === "z" && (e.metaKey || e.ctrlKey)) || e.key === "Backspace") undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [swipe, undo]);

  return (
    <div className="flex w-full flex-col items-center">
      {/* progress dots */}
      <div className="mb-4 flex gap-1.5" aria-label={`${cards.length - remaining.length} of ${cards.length} swiped`}>
        {cards.map((c) => (
          <span
            key={c.mint}
            className={`h-2 w-6 rounded-full transition-colors ${
              picks[c.mint] === "UP" ? "bg-emerald-400" : picks[c.mint] === "DOWN" ? "bg-rose-400" : "bg-white/15"
            }`}
          />
        ))}
      </div>

      <div
        className={`relative w-full transition-[height] duration-300 ${top ? "aspect-[3/4] max-h-[62vh]" : "h-0"}`}
      >
        <AnimatePresence custom={lastDir}>
          {remaining
            .slice(0, 3)
            .reverse()
            .map((card) => {
              const depth = remaining.indexOf(card);
              return <SwipeCard key={card.mint} card={card} depth={depth} active={depth === 0} onSwipe={swipe} />;
            })}
        </AnimatePresence>
      </div>

      {top && (
        <div className="mt-6 flex items-center gap-5">
          <button
            onClick={() => swipe("DOWN")}
            aria-label="Lags SOL (left arrow)"
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-rose-400/60 bg-rose-400/10 text-2xl text-rose-300 transition active:scale-90 hover:bg-rose-400/20"
          >
            ↓
          </button>
          <button
            onClick={undo}
            disabled={order.length === 0}
            aria-label="Undo"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-lg text-white/60 transition active:scale-90 disabled:opacity-30"
          >
            ↺
          </button>
          <button
            onClick={() => swipe("UP")}
            aria-label="Beats SOL (right arrow)"
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/60 bg-emerald-400/10 text-2xl text-emerald-300 transition active:scale-90 hover:bg-emerald-400/20"
          >
            ↑
          </button>
        </div>
      )}
      {top && <p className="mt-3 text-xs text-white/35">Swipe right = beats SOL · left = lags SOL · ← → keys</p>}
      {!top && order.length > 0 && (
        <button onClick={undo} className="mt-3 text-sm text-white/50 underline underline-offset-4">
          Undo last swipe
        </button>
      )}
    </div>
  );
}
