# Tailz — build plan

Source: `TailSwipe-Build-Plan.pdf` (product renamed **Tailz**). Hackathon: Long Tail (CoinGecko API x Superteam, Solana), Consumer Apps track.
**Deadline:** 15 Dec 2026 23:59 UTC (16 Dec 05:29 IST). Aim to submit on the evening of 15 Dec IST.

## What Tailz is
A Tinder-style game for long-tail Solana tokens. Swipe right = the token's price will be **higher** 24h after lock-in, left = **lower**. (Changed on 12 Dec from the PDF's "beats SOL" rule, which was too hard to explain.)
One wallet signature locks in the whole deck as Memo instructions onchain. CoinGecko data picks the tokens and settles the calls. Players build a streak and a public Alpha Score. Game only: no money staked, show a "not financial advice" disclaimer.

## Changes to the PDF plan (found while planning)

| # | Issue in the PDF | Change |
|---|---|---|
| 1 | **Vercel Hobby cron runs once a day at most**, so the hourly `/api/cron/settle` won't run there. | Daily build-deck stays on Vercel Cron. Settlement runs from a **GitHub Actions hourly schedule**, and `/api/me` and `/results` also settle any overdue calls for that wallet on load (so the demo never waits on a cron). |
| 2 | **Solana tx limit is 1232 bytes.** 10 memos in the PDF format (~95 bytes each) plus signature, keys and blockhash come to about 1,170 bytes: too close to the limit. | Compact memo format: one header memo `tailz:v1\|<deckDate>`, then one memo per call `<mint>\|U` or `<mint>\|D`. The client price and timestamp are dropped: the server ignores the price anyway, and `blockTime` gives the time. Add a size check before signing. |
| 3 | The hourly sweep fetches the settle price up to 1h late. | MVP: accept it and store the actual `settled_at`. Stretch: use pool OHLCV at exactly `called_at + 24h`. |
| 6 | "Beat SOL" was confusing to players. | **Rule is now plain up/down:** win if the token price at settle is above (UP) or below (DOWN) the price at call. Exact tie = VOID. Memo format unchanged (`U`/`D`). SOL price is still stored for context. Column `relative_return` renamed `token_return`. |
| 4 | Brand: "Tail Swipe" / `tailswipe:v1`. | **Tailz** / `tailz:v1` everywhere. |
| 5 | `tx_signature` is not unique in the schema. Several calls share one tx, so a unique constraint on the column is not possible. | Add a `submissions(tx_signature primary key, wallet, deck_date)` table to block replays. Keep `unique (wallet, deck_date, mint)` on calls. |

Everything else follows the PDF: stack, scoring, eligibility filters, routes, pages.

## Stack
Next.js (latest, App Router, TS) · Tailwind · framer-motion · @solana/wallet-adapter (Phantom, Solflare, Mobile Wallet Adapter for Seeker) · @solana/web3.js · Memo program · CoinGecko Pro API (Analyst plan, server-only) · Supabase Postgres · Vercel hosting + GitHub Actions for the hourly settle job. Package manager: pnpm.

## Build order (one git commit per step)

### Day 1 — Sat 12 Dec: live deck, swipeable
1. Scaffold: `git init`, Next.js + TS + Tailwind, wallet-adapter provider, cluster from env (devnet), `.env.example`, Supabase client (server: service role key, browser: anon key).
2. Check the CoinGecko docs (`docs.coingecko.com/llms.txt`) and confirm the exact paths, params and batch limits for: trending_pools, new_pools, pools (sort by volume), tokens/{addr}, onchain simple token_price, simple/price (SOL), pool ohlcv/hour.
3. `lib/coingecko.ts`: typed client, in-memory TTL cache (60s for lists, 30s for prices), retry with backoff on 429/5xx.
4. `lib/deck.ts`: about 4 trending, 3 new-ish and 3 mid-volume pools. Filters: liquidity ≥ $25k, 24h volume ≥ $10k, pool age ≥ 24h, dedupe by mint, skip stablecoins and wSOL, skip mints used in the last 3 decks. Backfill from the next bucket if one comes up short.
5. Supabase migration (all tables, so the deck can persist): `decks`, `users`, `calls`, `submissions`, indexes. `/api/deck` builds today's deck on demand if missing.
6. Swipe UI: `CardStack`, `SwipeCard` (drag, buttons, ← →), sparkline, symbol, liquidity, volume, pool age, progress dots x/10, green/red feedback. Mobile-first at 390px, dark theme.
   **Done when:** 10 live cards swipe locally.

### Day 2 — Sun 13 Dec: signed calls in the DB
7. `lib/memo.ts`: build and parse the compact memos. Build one tx (header memo + N call memos), check its size, and sign with the wallet.
8. `LockInBar`: "Lock in my calls" → sign → send → confirm → POST `/api/calls/submit`.
9. `lib/verify.ts` + `/api/calls/submit`: getTransaction (jsonParsed). Check the tx succeeded, the signer and fee payer equal the wallet, the memos parse, the mints are in today's deck, there are no duplicates or replays, and blockTime falls inside the deck day. Fetch token and SOL prices on the server, then insert the calls and upsert the user.
10. `/api/me` + `/profile/[wallet]`: calls with explorer links, streak, win rate.
    **Done when:** a real devnet batch shows up in the DB with an explorer link.

### Day 3 — Mon 14 Dec: full loop deployed
11. `lib/scoring.ts`: token return (P1/P0 − 1), win/loss/void, RUGGED (liquidity < $1k or no price → counts as DOWN), +10 per win, streak multiplier ×1 / ×1.5 / ×2, +5 long-tail bonus (liquidity < $100k). Unit-test these pure functions.
12. `/api/cron/settle`: batch price fetch, settle due calls, update user totals and streaks. Protected by `CRON_SECRET`. `SETTLE_WINDOW_HOURS` env var (0.1 for testing).
13. `/results`, `/leaderboard` (daily and all-time), `/api/leaderboard`.
14. Deploy to Vercel (`vercel.json` cron for build-deck at 00:05 UTC) and add the GitHub Actions hourly workflow for settle. Test the full loop on the deployed URL with a 6-minute settle window.
    **Done when:** swipe → sign → settle → leaderboard works on the live URL.

### Day 4 — Tue 15 Dec: polish and submit
15. `/api/og/[wallet]` share card + "Share on X" button.
16. Switch to mainnet-beta (env var plus a paid or Helius RPC), then make 3 real call txs for the explorer links.
17. README: what Tailz is, the CoinGecko endpoints used, the Solana integration, how to run it, built during the hackathon window.
18. Optional: Blink (`/api/actions/swipe` + `/actions.json`).
19. You: record the ≤3 min demo, post on X, submit on Superteam Earn.

**Cut order if behind:** Blink → OG card → daily leaderboard tab → streak multiplier. **Never cut:** live CoinGecko data, the wallet-signed Memo, settlement.

## What I need from you
- **CoinGecko Analyst API key** (free via the hackathon registration form). It goes in `.env.local` only.
- **Supabase project**: either I create one through the Supabase connector, or you create one and paste the URL and keys into `.env.local`.
- **A mainnet wallet with a little SOL** for testing the sign flow (done: first real lock-in on 12 Dec).
- **GitHub**: OK to create a public repo `tailz` with `gh`? **Vercel**: run `vercel login` once.
- Optional: a Helius RPC key (public RPC rate limits can break `getTransaction` during the demo).

## Repo layout
```
app/  page.tsx · results/ · leaderboard/ · profile/[wallet]/
      api/ deck · calls/submit · me · leaderboard · cron/build-deck · cron/settle · og/[wallet] · actions/swipe (stretch)
lib/  coingecko.ts · deck.ts · memo.ts · verify.ts · scoring.ts · supabase.ts
components/  SwipeCard · CardStack · LockInBar · ShareCard
supabase/migrations/  0001_init.sql
.github/workflows/settle.yml · vercel.json · .env.example
```
