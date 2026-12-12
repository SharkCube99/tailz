import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isWallet } from "@/lib/api";
import { shortAddr } from "@/lib/format";
import { getProfile } from "@/lib/profile";
import { settleWalletQuietly } from "@/lib/settle";
import { CallList, StatsHeader } from "@/components/ProfileView";
import { ShareButton } from "@/components/ShareButton";
import { profileShareText } from "@/lib/share";

export async function generateMetadata({ params }: PageProps<"/profile/[wallet]">): Promise<Metadata> {
  const { wallet } = await params;
  const title = `${shortAddr(wallet)} on Tailz`;
  const description = "Alpha Score on Tailz: swipe long-tail Solana tokens up or down, calls signed onchain.";
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function ProfilePage({ params }: PageProps<"/profile/[wallet]">) {
  const { wallet } = await params;
  if (!isWallet(wallet)) notFound();
  await settleWalletQuietly(wallet);
  const profile = await getProfile(wallet);

  return (
    <div className="space-y-5">
      <StatsHeader profile={profile} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-white/40">Best streak: {profile.bestStreak} wins in a row</p>
        <ShareButton wallet={wallet} text={profileShareText(profile)} />
      </div>
      <CallList calls={profile.calls} empty="This wallet hasn't made any calls yet." />
    </div>
  );
}
