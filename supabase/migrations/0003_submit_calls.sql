-- Atomically records one verified lock-in transaction: user, submission (replay guard) and its calls.
-- A replayed signature or a re-called card raises unique_violation (23505) and nothing is written.
create or replace function submit_calls(
  p_wallet text,
  p_signature text,
  p_deck_date date,
  p_called_at timestamptz,
  p_settle_at timestamptz,
  p_calls jsonb -- [{mint, direction, price_at_call, sol_at_call, liquidity_at_call}]
) returns int
language plpgsql
set search_path = public
as $$
declare
  n int;
begin
  insert into users (wallet) values (p_wallet) on conflict (wallet) do nothing;

  insert into submissions (tx_signature, wallet, deck_date, block_time)
  values (p_signature, p_wallet, p_deck_date, p_called_at);

  insert into calls (wallet, deck_date, mint, direction, price_at_call, sol_at_call, liquidity_at_call,
                     tx_signature, called_at, settle_at)
  select p_wallet, p_deck_date, c->>'mint', c->>'direction',
         nullif(c->>'price_at_call', '')::numeric,
         nullif(c->>'sol_at_call', '')::numeric,
         nullif(c->>'liquidity_at_call', '')::numeric,
         p_signature, p_called_at, p_settle_at
  from jsonb_array_elements(p_calls) as c;

  get diagnostics n = row_count;
  return n;
end;
$$;

-- Only the server (service role) may call it; PostgREST exposes public functions to anon by default.
revoke execute on function submit_calls(text, text, date, timestamptz, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function submit_calls(text, text, date, timestamptz, timestamptz, jsonb) to service_role;
