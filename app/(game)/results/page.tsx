"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { CallList, StatsHeader } from "@/components/ProfileView";
import { ShareButton } from "@/components/ShareButton";
import { profileShareText } from "@/lib/share";
import type { Profile } from "@/lib/types";

export default function ResultsPage() {
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const wallet = publicKey?.toBase58();
  const [result, setResult] = useState<{ wallet: string; profile?: Profile; error?: string } | null>(null);

  useEffect(() => {
    if (!wallet) return;
    let cancelled = false;
    fetch(`/api/me?wallet=${wallet}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
        if (!cancelled) setResult({ wallet, profile: body as Profile });
      })
      .catch((e: Error) => !cancelled && setResult({ wallet, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [wallet]);

  if (!wallet) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <p className="text-xl font-black">Connect a wallet to see your calls</p>
        <button onClick={() => setVisible(true)} className="mt-6 rounded-full bg-violet-500 px-6 py-3 font-bold">
          Connect wallet
        </button>
      </div>
    );
  }
  // Ignore a result that belongs to a previously connected wallet.
  const current = result?.wallet === wallet ? result : null;
  if (current?.error) return <p className="py-20 text-center text-sm text-rose-300">{current.error}</p>;
  if (!current?.profile) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-violet-400" />
      </div>
    );
  }

  const { profile } = current;
  return (
    <div className="space-y-5">
      <StatsHeader profile={profile} />
      <div className="flex items-center justify-between gap-3">
        <ShareButton wallet={wallet} text={profileShareText(profile)} />
        <Link href={`/profile/${wallet}`} className="text-xs text-white/50 underline underline-offset-4">
          Public profile ↗
        </Link>
      </div>
      <CallList calls={profile.calls} empty="No calls yet. Swipe today's deck and lock in." />
    </div>
  );
}
