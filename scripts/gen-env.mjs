// Writes .env.local with a fresh authority keypair and CRON_SECRET. Never prints secrets.
import { Keypair } from "@solana/web3.js";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) {
  console.error(".env.local already exists; not overwriting.");
  process.exit(1);
}
const kp = Keypair.generate();
const env = `# Tailz local env. Never commit this file.

# --- CoinGecko (paste your Analyst API key) ---
COINGECKO_API_KEY=
COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3

# --- Solana (mainnet) ---
NEXT_PUBLIC_SOLANA_CLUSTER=mainnet-beta
# Mainnet RPC URL (e.g. Helius). Server only: browsers reach it through /api/rpc.
RPC_URL=
# Origin sent to a domain-restricted RPC key (defaults to the production URL)
RPC_ORIGIN=

# --- Supabase (URL and anon key filled by Claude) ---
SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
# Paste from Supabase dashboard > Project Settings > API Keys > service_role / secret. Server only.
SUPABASE_SERVICE_ROLE_KEY=

# --- Jobs ---
CRON_SECRET=${randomBytes(24).toString("hex")}
SETTLE_WINDOW_HOURS=24

# --- Server authority wallet (settlement receipts). Public key: ${kp.publicKey.toBase58()} ---
AUTHORITY_PUBLIC_KEY=${kp.publicKey.toBase58()}
AUTHORITY_SECRET_KEY=${JSON.stringify(Array.from(kp.secretKey))}
`;
writeFileSync(".env.local", env);
console.log("Wrote .env.local. Authority public key:", kp.publicKey.toBase58());
