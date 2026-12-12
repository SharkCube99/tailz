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
  priceChange24h: number | null;
  poolCreatedAt: string | null;
  source: "trending" | "new" | "volume";
  sparkline: number[];
};

export type Direction = "UP" | "DOWN";

export type DeckResponse = {
  deckDate: string;
  cards: Card[];
  /** mints this wallet has already locked in today */
  called: Record<string, Direction>;
};
