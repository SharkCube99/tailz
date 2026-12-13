-- Market cap and FDV per card, from CoinGecko onchain tokens/multi at deck build time.
-- CoinGecko leaves market_cap_usd null for tokens without a verified circulating supply; cards fall back to FDV.
alter table decks add column if not exists market_cap_usd numeric;
alter table decks add column if not exists fdv_usd numeric;
