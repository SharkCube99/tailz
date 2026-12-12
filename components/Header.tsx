"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Wallet button reads window state: render it client-side only to avoid hydration mismatches.
const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false, loading: () => <div className="h-10 w-32 rounded-full bg-white/10" /> },
);

const NAV = [
  { href: "/", label: "Play" },
  { href: "/results", label: "Results" },
  { href: "/leaderboard", label: "Board" },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-2xl font-black tracking-tight">
          tail<span className="text-violet-400">z</span>
        </Link>
        <nav className="flex gap-1 text-sm">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                path === n.href ? "bg-white/10 text-white" : "text-white/50 hover:text-white"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="tailz-wallet">
          <WalletMultiButton />
        </div>
      </div>
    </header>
  );
}
