"use client";

import { useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl, type Cluster } from "@solana/web3.js";
import "@solana/wallet-adapter-react-ui/styles.css";

export const CLUSTER = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER || "mainnet-beta") as Cluster;

export function WalletProviders({ children }: { children: ReactNode }) {
  // Browser RPC goes through our own /api/rpc proxy so the provider key never reaches the client.
  // (During SSR there's no window; the connection is only used in the browser.)
  const endpoint = useMemo(
    () => (typeof window === "undefined" ? clusterApiUrl(CLUSTER) : `${window.location.origin}/api/rpc`),
    [],
  );
  // Phantom, Solflare, Backpack etc. register via Wallet Standard; Mobile Wallet Adapter
  // (Seeker / Seed Vault) is added automatically by WalletProvider on Android.
  const wallets = useMemo(() => [], []);
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
