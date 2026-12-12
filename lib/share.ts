/** Post text for sharing a profile on X. Plain function: usable on server and client. */
export function profileShareText(p: { totalPoints: number; wins: number; losses: number; currentStreak: number }): string {
  const settled = p.wins + p.losses;
  if (settled === 0) return "I'm swiping the Solana long tail on Tailz. Up or down in 24h? Calls signed onchain.";
  const rate = Math.round((p.wins / settled) * 100);
  const streak = p.currentStreak >= 2 ? ` · ${p.currentStreak}-win streak` : "";
  return `My Tailz Alpha Score: ${p.totalPoints} (${p.wins}W/${p.losses}L, ${rate}% hit rate${streak}). Can you read the Solana long tail better?`;
}
