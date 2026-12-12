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
  { href: "/", label: "Play", icon: "🃏" },
  { href: "/results", label: "Results", icon: "📊" },
  { href: "/leaderboard", label: "Leaderboard", icon: "🏆" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-2xl font-black tracking-tight">
          tail<span className="text-violet-400">z</span>
        </Link>
        <div className="tailz-wallet">
          <WalletMultiButton />
        </div>
      </div>
    </header>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-zinc-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto grid max-w-md grid-cols-3">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                active ? "text-white" : "text-white/40 hover:text-white/70"
              }`}
            >
              <span className={`text-lg ${active ? "" : "opacity-60 grayscale"}`}>{n.icon}</span>
              {n.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
