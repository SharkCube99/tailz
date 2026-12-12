import type { NextRequest } from "next/server";
import { errorJson, isWallet, json } from "@/lib/api";
import { getProfile } from "@/lib/profile";
import { settleWalletQuietly } from "@/lib/settle";

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet");
  if (!isWallet(wallet)) return json({ error: "Invalid wallet" }, 400);
  try {
    await settleWalletQuietly(wallet);
    return json(await getProfile(wallet));
  } catch (e) {
    return errorJson(e);
  }
}
