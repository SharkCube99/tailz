-- Sparkline (24 hourly closes) stored with the deck so it is fetched once per day.
alter table decks add column if not exists sparkline jsonb not null default '[]'::jsonb;
-- One card per slot: a concurrent second deck build fails atomically instead of adding extra cards.
alter table decks add constraint decks_date_position_key unique (deck_date, position);
