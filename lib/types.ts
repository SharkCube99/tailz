export type Card = {
  position: number;
  mint: string;
  poolAddress: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  /** CoinGecko market cap; null when CoinGecko has no verified circulating supply (show fdvUsd then). */
  marketCapUsd: number | null;
  fdvUsd: number | null;
  priceChange24h: number | null;
  poolCreatedAt: string | null;
  source: "trending" | "new" | "volume";
  sparkline: number[];
};

export type Direction = "UP" | "DOWN";

/** Locked-in calls from all players for one token on one deck day. */
export type Sentiment = { up: number; down: number };

export type DeckResponse = {
  deckDate: string;
  cards: Card[];
  /** mints this wallet has already locked in today */
  called: Record<string, Direction>;
  /** crowd sentiment per mint for today's deck */
  sentiment: Record<string, Sentiment>;
};

export type CallStatus = "OPEN" | "WIN" | "LOSS" | "VOID";

export type ProfileCall = {
  id: string;
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  deckDate: string;
  direction: Direction;
  status: CallStatus;
  priceAtCall: number | null;
  priceAtSettle: number | null;
  solAtCall: number | null;
  solAtSettle: number | null;
  /** token price change over the window, e.g. 0.12 = +12% */
  tokenReturn: number | null;
  points: number;
  rugged: boolean;
  txSignature: string;
  calledAt: string;
  settleAt: string;
  crowd: Sentiment | null;
};

export type Profile = {
  wallet: string;
  totalPoints: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
  /** 0-1, null when nothing has settled yet */
  winRate: number | null;
  calls: ProfileCall[];
  bestCall: ProfileCall | null;
};

export type LeaderboardEntry = {
  wallet: string;
  points: number;
  wins: number;
  losses: number;
  /** current streak (all-time board only) */
  streak: number | null;
};

export type LeaderboardResponse = { range: "all" | "daily"; day: string; entries: LeaderboardEntry[] };
