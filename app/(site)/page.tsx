import Link from "next/link";
import { DownloadButtons } from "@/components/landing/DownloadButtons";
import { PhoneMock } from "@/components/landing/PhoneMock";
import { loadDeck } from "@/lib/deck";
import { pct } from "@/lib/format";
import { REPO_URL } from "@/lib/site";
import { db } from "@/lib/supabase";
import { deckDate } from "@/lib/time";
import type { Card } from "@/lib/types";

// Live bits (today's deck, player and call counts) refresh every 5 minutes.
export const revalidate = 300;

async function landingData(): Promise<{ cards: Card[]; players: number; calls: number }> {
  try {
    const [cards, users, calls] = await Promise.all([
      loadDeck(deckDate()),
      db().from("users").select("wallet", { count: "exact", head: true }),
      db().from("calls").select("id", { count: "exact", head: true }),
    ]);
    return { cards, players: users.count ?? 0, calls: calls.count ?? 0 };
  } catch {
    return { cards: [], players: 0, calls: 0 };
  }
}

const STEPS = [
  { n: "1", title: "Swipe 10 tokens", body: "Every day at 00:00 UTC a fresh deck of long-tail Solana tokens drops. Right if it'll be higher in 24h, left if lower." },
  { n: "2", title: "Lock in onchain", body: "One wallet signature writes all your calls to Solana as memos. Timestamped, public and impossible to edit afterwards." },
  { n: "3", title: "Wait 24 hours", body: "Each call settles exactly 24h after you signed, scored against live CoinGecko prices." },
  { n: "4", title: "Build your Alpha Score", body: "Points, streak multipliers and a public profile card you can share. Climb the daily and all-time leaderboards." },
];

const FEATURES = [
  { icon: "🦎", title: "Live CoinGecko onchain data", body: "Trending pools, fresh launches and volume leaders, filtered for real liquidity: no stables, no wrapped majors, no dust." },
  { icon: "⛓️", title: "Provable track record", body: "Calls live in Solana memo transactions you signed. Anyone can check them on Solscan; no screenshots needed." },
  { icon: "👥", title: "Crowd sentiment", body: "After each swipe, see how other players called it. Agree with the crowd or go contrarian." },
  { icon: "🔥", title: "Streaks & multipliers", body: "Three correct calls in a row earn ×1.5, six earn ×2. Spot a winner under $100k liquidity for a bonus." },
  { icon: "🏆", title: "Leaderboards", body: "Daily and all-time rankings, with a profile page and a share card for every wallet." },
  { icon: "⚡", title: "Playable on X", body: "Share a Blink and friends can call today's tokens straight from their feed with a wallet extension." },
];

const FAQ = [
  { q: "Do I bet or stake money?", a: "No. Tailz is a game: nothing is staked, nothing is paid out and the app never asks to move your tokens. You only pay the Solana network fee for one signature a day (about 0.00001 SOL)." },
  { q: "Which wallets work?", a: "On Android, any Mobile Wallet Adapter wallet (Phantom, Solflare, Seed Vault on Seeker). On desktop, any Wallet Standard extension such as Phantom, Solflare or Backpack." },
  { q: "Where do the tokens and prices come from?", a: "CoinGecko's onchain API: trending pools, new pools and top-volume pools on Solana, plus live token prices for settlement." },
  { q: "How is a call scored?", a: "Correct direction after 24h earns 10 points, times your streak multiplier, plus 5 if the token had under $100k liquidity when you called it. A rug counts as down." },
  { q: "Is the iPhone app coming?", a: "Yes, iOS is on the way. Until then you can play on the web in Safari with a wallet app's browser." },
];

export default async function Landing() {
  const { cards, players, calls } = await landingData();

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.35),transparent_65%)]" aria-hidden />

      {/* nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="text-2xl font-black tracking-tight">
          tail<span className="text-violet-400">z</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-white/60 md:flex">
          <a href="#how" className="hover:text-white">How it works</a>
          <a href="#features" className="hover:text-white">Features</a>
          <a href="#download" className="hover:text-white">Download</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
        </nav>
        <Link href="/play" className="rounded-full bg-violet-500 px-5 py-2.5 text-sm font-bold transition hover:bg-violet-400">
          Play now
        </Link>
      </header>

      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-8 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div className="text-center md:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> New deck every day · Solana mainnet
          </p>
          <h1 className="mt-5 text-5xl font-black leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            Swipe the <span className="bg-gradient-to-r from-violet-300 to-fuchsia-400 bg-clip-text text-transparent">Solana long tail.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-white/65 md:mx-0">
            10 under-the-radar tokens a day, live from CoinGecko. Swipe right if it goes up in 24h, left if it goes down. One
            signature puts your calls onchain, and your Alpha Score speaks for itself.
          </p>
          <div className="mt-8">
            <DownloadButtons />
          </div>
          <p className="mt-6 text-xs text-white/40">Free to play · no money staked · one tiny network fee per day</p>
        </div>
        <PhoneMock card={cards[0] ?? null} next={cards[1] ?? null} />
      </section>

      {/* live strip */}
      <section className="border-y border-white/5 bg-white/[0.02]">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="text-center md:text-left">
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-white/45">Today&apos;s deck · {deckDate()}</h2>
              <p className="mt-1 text-white/60">Picked from CoinGecko&apos;s trending, fresh and top-volume Solana pools.</p>
            </div>
            <div className="flex gap-8 text-center">
              <div>
                <div className="text-3xl font-black tabular-nums">{players}</div>
                <div className="text-xs uppercase tracking-wider text-white/40">players</div>
              </div>
              <div>
                <div className="text-3xl font-black tabular-nums">{calls}</div>
                <div className="text-xs uppercase tracking-wider text-white/40">calls onchain</div>
              </div>
            </div>
          </div>
          {cards.length > 0 && (
            <ul className="mt-8 flex flex-wrap justify-center gap-2.5 md:justify-start">
              {cards.map((c) => (
                <li key={c.mint} className="flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900 py-1.5 pl-1.5 pr-3.5">
                  {c.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.imageUrl} alt="" className="h-7 w-7 rounded-full bg-zinc-700 object-cover" />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500/30 text-[10px] font-bold">
                      {c.symbol.slice(0, 2)}
                    </span>
                  )}
                  <span className="text-sm font-bold">${c.symbol}</span>
                  <span className={`text-xs font-semibold ${(c.priceChange24h ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {pct(c.priceChange24h)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-10 px-5 py-24">
        <h2 className="text-center text-3xl font-black sm:text-4xl">60 seconds a day</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-white/55">Read the chart, trust your gut, sign once.</p>
        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-3xl border border-white/10 bg-zinc-900/60 p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/20 font-black text-violet-300">{s.n}</span>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/55">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-10 px-5 pb-24">
        <h2 className="text-center text-3xl font-black sm:text-4xl">Built for degens who want receipts</h2>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-6">
              <div className="text-3xl">{f.icon}</div>
              <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/55">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* scoring */}
      <section className="mx-auto max-w-6xl px-5 pb-24">
        <div className="grid gap-6 rounded-[2rem] border border-violet-400/20 bg-gradient-to-br from-violet-600/20 via-zinc-900 to-zinc-950 p-8 md:grid-cols-4 md:p-10">
          <div className="md:col-span-1">
            <h2 className="text-2xl font-black">Scoring</h2>
            <p className="mt-2 text-sm text-white/55">Simple rules, settled by CoinGecko prices.</p>
          </div>
          {[
            ["+10", "for every correct call"],
            ["×1.5 / ×2", "after 3 / 6 wins in a row"],
            ["+5", "bonus when liquidity was under $100k"],
          ].map(([big, small]) => (
            <div key={big} className="rounded-2xl bg-black/20 p-5">
              <div className="text-3xl font-black text-violet-200">{big}</div>
              <div className="mt-1 text-sm text-white/60">{small}</div>
            </div>
          ))}
        </div>
      </section>

      {/* download */}
      <section id="download" className="mx-auto max-w-3xl scroll-mt-10 px-5 pb-24 text-center">
        <h2 className="text-3xl font-black sm:text-4xl">Get Tailz on your phone</h2>
        <p className="mx-auto mt-3 max-w-lg text-white/55">
          The Android app connects to your Solana wallet with Mobile Wallet Adapter. iOS is coming soon.
        </p>
        <div className="mt-8">
          <DownloadButtons centered />
        </div>
      </section>

      {/* faq */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-10 px-5 pb-24">
        <h2 className="text-center text-3xl font-black sm:text-4xl">FAQ</h2>
        <div className="mt-10 space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-white/10 bg-zinc-900/60 px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <span className="text-white/40 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-white/60">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* footer */}
      <footer className="border-t border-white/5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-5 py-10 text-sm text-white/45 md:flex-row">
          <div className="text-center md:text-left">
            <div className="text-xl font-black text-white">
              tail<span className="text-violet-400">z</span>
            </div>
            <p className="mt-1">Built for the Long Tail Hackathon · CoinGecko API × Superteam</p>
          </div>
          <nav className="flex flex-wrap justify-center gap-5">
            <Link href="/play" className="hover:text-white">Play</Link>
            <Link href="/leaderboard" className="hover:text-white">Leaderboard</Link>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-white">GitHub</a>
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="hover:text-white">
              Data by CoinGecko
            </a>
          </nav>
        </div>
        <p className="mx-auto max-w-3xl px-5 pb-10 text-center text-[11px] leading-relaxed text-white/30">
          Game only. Not financial advice. No money is staked and nothing is paid out. Long-tail tokens are extremely
          risky and can go to zero.
        </p>
      </footer>
    </div>
  );
}
