const CLUSTER = process.env.NEXT_PUBLIC_SOLANA_CLUSTER || "mainnet-beta";

export function txUrl(signature: string) {
  return `https://solscan.io/tx/${signature}${CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`}`;
}

export function accountUrl(address: string) {
  return `https://solscan.io/account/${address}${CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`}`;
}
