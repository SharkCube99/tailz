import { WalletProviders } from "@/components/WalletProviders";
import { Header, TabBar } from "@/components/Header";

/** App shell for the game: wallet, header and bottom tab bar. The landing page doesn't load any of this. */
export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <WalletProviders>
      <Header />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-6 pt-4">{children}</main>
      <footer className="mx-auto w-full max-w-md px-4 pb-24 text-center text-[11px] leading-relaxed text-white/35">
        Game only. Not financial advice. No money is staked. Long-tail tokens are extremely risky and can go to zero.
        Data from{" "}
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          CoinGecko
        </a>
        .
      </footer>
      <TabBar />
    </WalletProviders>
  );
}
