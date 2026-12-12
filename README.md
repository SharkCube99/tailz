# Tailz: swipe the Solana long tail

**Live:** https://tailz-mauve.vercel.app (product page) · **Play:** https://tailz-mauve.vercel.app/play · Built for the Long Tail Hackathon (CoinGecko API × Superteam), Consumer Apps track.

**Platforms:** web (any desktop wallet extension, or a mobile wallet's in-app browser) · native Android app ([download the APK](https://github.com/SharkCube99/tailz/releases/latest/download/tailz.apk), see [Android app](#android-app)) · iOS coming soon.

Tailz is a daily swipe game over long-tail Solana tokens. Each day you get a deck of 10 small-cap tokens pulled live from CoinGecko's onchain data. For each one you guess where the price will be 24 hours later: swipe **right for up**, **left for down**. When the deck is done you sign **one Solana transaction** that writes all 10 calls onchain as Memo instructions. After 24h the server settles every call against CoinGecko prices and you earn points, streaks and a public Alpha Score.

> Game only. No money is staked and nothing is paid out. The only cost is the Solana network fee for the one signature (about 0.00001 SOL).

## Why

The long tail is where most Solana tokens live, and where most people lose money because they have never practised reading it. Tailz turns that into a 60-second daily habit with a verifiable track record:

- **Discovery:** every deck surfaces 10 tokens you have probably never seen. Fresh pools, trending pools and volume leaders, all filtered for real liquidity.
- **Skin in the game, no money at risk:** calls are signed by your wallet and timestamped onchain, so a score can't be faked or edited after the fact.
- **Social:** after each swipe you see what the crowd called. The leaderboard and a shareable score card (with an OG image) let you compare.

## How a day works

1. **Deck build (00:05 UTC, Vercel Cron):** pull candidates from CoinGecko, filter, pick 10, and store them with a 24-point hourly sparkline.
2. **Swipe:** drag the card, tap the buttons or use the ← → keys. Picks are saved locally until you sign, and you can undo.
3. **Lock in:** one transaction with a header memo `tailz:v1|<date>` plus one memo per call, `<mint>|U` or `<mint>|D`. The server fetches the confirmed transaction, checks the signer, the memos, the deck and the date, then records the entry prices.
4. **Settle (hourly, GitHub Actions; also when you open your results):** calls older than 24h are scored against current CoinGecko prices.
5. **Score:**
   - **+10** for a correct call, times a streak multiplier: ×1.5 after 3 straight wins, ×2 after 6.
   - **+5** bonus when the token's liquidity at call time was under $100k.
   - A token that rugs (price gone, or liquidity under $1k) counts as **down**.

## CoinGecko API usage

All market data comes from the CoinGecko Pro API (`x-cg-pro-api-key`). Server side only, with a short in-memory cache and retry on 429/5xx (`lib/coingecko.ts`).

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/networks/solana/trending_pools?duration=24h\|6h` | Trending candidates for the deck, and the "fresh" bucket (6h trending) |
| `GET /onchain/networks/solana/new_pools` | Fresh-pool candidates (pools 1–7 days old) |
| `GET /onchain/networks/solana/pools?sort=h24_volume_usd_desc` | Volume-leader candidates |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | 24h hourly sparkline on each card |
| `GET /onchain/simple/networks/solana/token_price/{addresses}?include_total_reserve_in_usd=true` | Entry price and liquidity at lock-in, then exit price and rug check at settlement (batched, up to 100 tokens per call) |
| `GET /simple/price?ids=solana&vs_currencies=usd` | SOL reference price stored with each call |

**Deck filters:**
- Liquidity between $25k and $3M; 24h volume of at least $10k; pool at least 24h old.
- Excluded: stablecoins, wSOL, wrapped BTC/ETH and liquid-staking tokens.
- No repeats from the last 3 decks.

**Mix:** 3 fresh, 4 trending and 3 volume leaders.

## Solana usage

- **Wallets:** Solana Wallet Adapter, with Wallet Standard auto-detect (Phantom, Solflare, Backpack and others) and Mobile Wallet Adapter on Android.
- **Onchain record:** the [Memo program](https://solscan.io/account/MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr) (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`). Each lock-in is one transaction: ComputeBudget instructions sized from the memo bytes, a header memo, and one memo per call (`lib/memo.ts`).
- **Server verification (`lib/verify.ts`):**
  - The transaction is confirmed with no error.
  - The fee payer is the signer and matches the claimed wallet.
  - The memos parse correctly, every token is on that day's deck, and the block time falls on the deck date.
  - A signature can be submitted only once, and each wallet gets one call per token per day (enforced in Postgres).
- **Example lock-in on mainnet:** [4YwCVYVv…J5vQu](https://solscan.io/tx/4YwCVYVvwSCof3cyj7uS8uJwAvmjGT1G3FycjxnULbQognkgfHmGTLoN6exwDEWZ2PrujSSms1B9s8aKoo9J5vQu)

## Blink: play from an X post

Tailz is also a [Solana Action](https://solana.com/docs/advanced/actions), so the deck can be played without opening the site. Share **https://tailz-mauve.vercel.app/blink**. Blink-aware clients (wallet extensions on X, dial.to) render today's card with **↓ Down / ↑ Up** buttons; everyone else is redirected to the game.

- `GET /actions.json` maps `/blink` to `/api/actions/swipe` (with the spec's CORS, `X-Action-Version` and `X-Blockchain-Ids` headers).
- `GET /api/actions/swipe?i=<n>` returns the card: a 1:1 image from `/api/actions/image` (logo, price, 24h change, sparkline, liquidity, volume, pool age) plus the crowd's split.
- `POST /api/actions/swipe?i=<n>&dir=U|D` with `{ account }` returns an unsigned memo transaction for that single call, with the player as fee payer.
- Action chaining: after it confirms, the client posts `{ account, signature }` to `/api/actions/swipe/next`. That endpoint verifies and records the call with exactly the same code as the in-app lock-in (`lib/lockin.ts`), then serves the next card the wallet hasn't called. After the last one it returns a "completed" card with a link to the player's results.
- Raw action (what a blink client reads): https://tailz-mauve.vercel.app/api/actions/swipe

## Android app

A native Kotlin + Jetpack Compose app in [`android/`](android), on the same backend as the site. The swipe deck has drag gestures, a crowd toast after each swipe, and the Results and Leaderboard tabs.

- **No keys and no transaction code on the device.** `POST /api/tx/lockin` builds the unsigned memo transaction for the player's calls. The app passes it to the player's wallet through **Solana Mobile Wallet Adapter** (`signAndSendTransactions`, works with Phantom, Solflare, Seed Vault). It then posts the signature to `/api/calls/submit`, which verifies it onchain like the web flow does.
- Swipes are saved on the device until they are signed, so closing the app loses nothing.
- **Forced updates.** On every launch and resume the app calls `GET /api/app/version`. Any install below `minVersionCode` gets a blocking **Update required** screen with a download link; there is no way into the app without updating. The check fails open when offline. [`app-version.json`](app-version.json) is the single source of truth: Gradle reads `versionCode` / `versionName` from it and the API serves it. Every release is mandatory unless it sets a lower `minVersionCode`.
- **Releasing an update, in this order:**
  1. Bump `versionCode` (+1), `versionName` and `notes` in `app-version.json` (don't push yet).
  2. `cd android && ./gradlew assembleRelease`, signed with the same release keystore, so it installs over the old app and keeps players' data.
  3. Publish the APK as a GitHub release asset named `tailz.apk`.
  4. Push the bumped `app-version.json`. Vercel deploys and older installs are blocked until they update. If you push before step 3, blocked players would download the old APK again.
- Build: `cd android && ./gradlew assembleRelease` (JDK 17+, Android SDK 36). Release signing reads the gitignored `android/keystore.properties`; without it the build falls back to the debug key.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, Tailwind 4, Motion.
- Supabase Postgres. RLS is on with no public policies; all access goes through the server's service role. Writes go through atomic SQL functions: `submit_calls`, and `settle_wallet` with optimistic concurrency.
- Vercel, with a daily cron for the deck. GitHub Actions runs the hourly settlement.
- Vitest for unit tests of memo parsing, scoring and crowd messages.

```
app/         (site)/page.tsx (landing) · (game)/ play/ · results/ · leaderboard/ · profile/[wallet]/ (+ opengraph-image)
app/api/     deck · calls/submit · tx/lockin · rpc · app/version · me · leaderboard · cron/build-deck · cron/settle · actions/swipe (+ next, image)
lib/         coingecko · deck · memo · verify · lockin · blink · scoring · settle · sentiment · profile
components/  SwipeCard · CardStack · LockInBar · Crowd · ProfileView · ShareButton · landing/
supabase/migrations/  0001–0007
android/     Kotlin + Compose app (Api · Wallet (MWA) · TailzState · ui/Play · Results · Leaderboard)
```

## Run locally

```bash
pnpm install
cp .env.example .env.local   # fill in the keys below
pnpm dev                     # http://localhost:3000
pnpm test                    # unit tests
```

| Variable | Notes |
| --- | --- |
| `COINGECKO_API_KEY` | CoinGecko Pro / Analyst key (server only) |
| `RPC_URL` | Solana mainnet RPC (e.g. Helius). Server only: the browser goes through the `/api/rpc` proxy (method allowlist, rate limit), so the key is never shipped to clients |
| `RPC_ORIGIN` | Origin header the server sends to a domain-restricted RPC key (defaults to the production URL) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Apply `supabase/migrations/*.sql` in order |
| `CRON_SECRET` | Bearer token for `/api/cron/*` |
| `SETTLE_WINDOW_HOURS` | Defaults to 24 |

For the hourly settlement on GitHub Actions, add the repository secrets `APP_URL` and `CRON_SECRET`.

## Built during the hackathon

All code in this repository was written during the hackathon window (December 2026). Commit history: https://github.com/SharkCube99/tailz/commits/master
