"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Card, Direction, Sentiment } from "@/lib/types";
import { crowdMessage } from "./Crowd";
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
  sentiment,
  onComplete,
}: {
  deckDate: string;
  cards: Card[];
  sentiment: Record<string, Sentiment>;
  /** Called with picks in deck order whenever every card has a pick. */
  onComplete: (picks: { card: Card; direction: Direction }[] | null) => void;
}) {
  // Swipes are queued locally (restored on reload) until they are signed.
  const [{ picks, order }, setState] = useState<{ picks: Picks; order: string[] }>(() => restore(deckDate, cards));
  const [lastDir, setLastDir] = useState<Direction>("UP");
  const [toast, setToast] = useState<{ id: number; text: string; agree: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

      // Crowd sentiment reveal (only after the swipe, so it doesn't sway the pick).
      const s = sentiment[top.mint] ?? { up: 0, down: 0 };
      const n = s.up + s.down;
      const agree = n === 0 || (dir === "UP" ? s.up : s.down) * 2 >= n;
      setToast({ id: Date.now(), text: crowdMessage(top.symbol, dir, s), agree });
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 2200);
    },
    [top, sentiment],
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

      <div className="pointer-events-none relative h-0 w-full" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`absolute inset-x-6 -top-14 z-20 rounded-2xl px-4 py-2.5 text-center text-sm font-semibold shadow-lg backdrop-blur ${
                toast.agree ? "bg-zinc-800/95 text-white" : "bg-amber-400/90 text-zinc-950"
              }`}
            >
              👥 {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {top && (
        <div className="mt-6 flex items-center gap-5">
          <button
            onClick={() => swipe("DOWN")}
            aria-label="Down (left arrow)"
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
            aria-label="Up (right arrow)"
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/60 bg-emerald-400/10 text-2xl text-emerald-300 transition active:scale-90 hover:bg-emerald-400/20"
          >
            ↑
          </button>
        </div>
      )}
      {top && <p className="mt-3 text-xs text-white/35">Swipe right = up · left = down · ← → keys</p>}
      {!top && order.length > 0 && (
        <button onClick={undo} className="mt-3 text-sm text-white/50 underline underline-offset-4">
          Undo last swipe
        </button>
      )}
    </div>
  );
}
