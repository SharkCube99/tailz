import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isWallet } from "@/lib/api";
import { shortAddr } from "@/lib/format";
import { getProfile } from "@/lib/profile";
import { settleWalletQuietly } from "@/lib/settle";
import { CallList, StatsHeader } from "@/components/ProfileView";

export async function generateMetadata({ params }: PageProps<"/profile/[wallet]">): Promise<Metadata> {
  const { wallet } = await params;
  return { title: `${shortAddr(wallet)} on Tailz` };
}

export default async function ProfilePage({ params }: PageProps<"/profile/[wallet]">) {
  const { wallet } = await params;
  if (!isWallet(wallet)) notFound();
  await settleWalletQuietly(wallet);
  const profile = await getProfile(wallet);

  return (
    <div className="space-y-5">
      <StatsHeader profile={profile} />
      <p className="text-center text-xs text-white/40">Best streak: {profile.bestStreak} wins in a row</p>
      <CallList calls={profile.calls} empty="This wallet hasn't made any calls yet." />
    </div>
  );
}
