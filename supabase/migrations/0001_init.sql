-- Tailz initial schema. All access goes through server routes using the service role key;
-- RLS is enabled with no policies so the anon key cannot read or write anything directly.

create table if not exists decks (
  deck_date date not null,
  position smallint not null,
  mint text not null,
  pool_address text not null,
  symbol text,
  name text,
  image_url text,
  price_usd numeric,
  liquidity_usd numeric,
  volume_24h_usd numeric,
  price_change_24h numeric,
  pool_created_at timestamptz,
  source text, -- trending | new | volume
  created_at timestamptz not null default now(),
  primary key (deck_date, mint)
);
create index if not exists decks_mint_idx on decks (mint, deck_date desc);

create table if not exists users (
  wallet text primary key,
  created_at timestamptz not null default now(),
  total_points int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  current_streak int not null default 0,
  best_streak int not null default 0
);

-- One row per signed deck transaction. Primary key blocks replayed signatures.
create table if not exists submissions (
  tx_signature text primary key,
  wallet text not null references users(wallet),
  deck_date date not null,
  block_time timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists calls (
  id uuid primary key default gen_random_uuid(),
  wallet text not null references users(wallet),
  deck_date date not null,
  mint text not null,
  direction text not null check (direction in ('UP', 'DOWN')),
  price_at_call numeric,
  sol_at_call numeric,
  liquidity_at_call numeric,
  tx_signature text not null references submissions(tx_signature),
  called_at timestamptz not null,
  settle_at timestamptz not null,
  status text not null default 'OPEN' check (status in ('OPEN', 'WIN', 'LOSS', 'VOID')),
  price_at_settle numeric,
  sol_at_settle numeric,
  relative_return numeric,
  points int not null default 0,
  rugged boolean not null default false,
  settled_at timestamptz,
  unique (wallet, deck_date, mint)
);
create index if not exists calls_status_settle_idx on calls (status, settle_at);
create index if not exists calls_wallet_idx on calls (wallet, called_at desc);
create index if not exists calls_deck_date_idx on calls (deck_date);

alter table decks enable row level security;
alter table users enable row level security;
alter table submissions enable row level security;
alter table calls enable row level security;
