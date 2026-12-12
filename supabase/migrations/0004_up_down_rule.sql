-- Game rule changed from "beat SOL" to plain "up or down in 24h" (12 Dec 2026).
-- The settled metric is now the token's own return; SOL prices are still stored for context.
alter table calls rename column relative_return to token_return;
