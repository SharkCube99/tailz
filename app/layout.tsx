import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { WalletProviders } from "@/components/WalletProviders";
import { Header, TabBar } from "@/components/Header";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  twitter: { card: "summary_large_image" },
  title: "Tailz — swipe the Solana long tail",
  description:
    "Swipe right if a long-tail Solana token will go up in the next 24h, left if it will go down. Calls are signed onchain. Powered by CoinGecko.",
};

export const viewport: Viewport = { themeColor: "#09090b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-950 text-white">
        <WalletProviders>
          <Header />
          <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-6 pt-4">{children}</main>
          <footer className="mx-auto w-full max-w-md px-4 pb-24 text-center text-[11px] leading-relaxed text-white/35">
            Game only. Not financial advice. No money is staked. Long-tail tokens are extremely risky and can go to
            zero. Data from{" "}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="underline underline-offset-2">
              CoinGecko
            </a>
            .
          </footer>
          <TabBar />
        </WalletProviders>
      </body>
    </html>
  );
}
