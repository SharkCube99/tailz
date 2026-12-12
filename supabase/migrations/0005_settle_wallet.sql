-- Atomically settles a batch of one wallet's calls and writes the new user totals.
-- Optimistic concurrency: the caller passes the totals it computed from; if another settler
-- changed them (or settled any of these calls) first, this raises 40001 and nothing is written.
create or replace function settle_wallet(
  p_wallet text,
  p_expected jsonb, -- {total_points, wins, losses, current_streak}
  p_calls jsonb,    -- [{id, status, price_at_settle, sol_at_settle, token_return, points, rugged}]
  p_totals jsonb    -- {total_points, wins, losses, current_streak, best_streak}
) returns int
language plpgsql
set search_path = public
as $$
declare
  n int;
begin
  perform 1 from users
  where wallet = p_wallet
    and total_points = (p_expected->>'total_points')::int
    and wins = (p_expected->>'wins')::int
    and losses = (p_expected->>'losses')::int
    and current_streak = (p_expected->>'current_streak')::int
  for update;
  if not found then
    raise exception 'user totals changed for %', p_wallet using errcode = '40001';
  end if;

  update calls c set
    status = x.status,
    price_at_settle = x.price_at_settle,
    sol_at_settle = x.sol_at_settle,
    token_return = x.token_return,
    points = x.points,
    rugged = x.rugged,
    settled_at = now()
  from jsonb_to_recordset(p_calls) as x(
    id uuid, status text, price_at_settle numeric, sol_at_settle numeric,
    token_return numeric, points int, rugged boolean
  )
  where c.id = x.id and c.wallet = p_wallet and c.status = 'OPEN';

  get diagnostics n = row_count;
  if n <> jsonb_array_length(p_calls) then
    raise exception 'some calls were already settled for %', p_wallet using errcode = '40001';
  end if;

  update users set
    total_points = (p_totals->>'total_points')::int,
    wins = (p_totals->>'wins')::int,
    losses = (p_totals->>'losses')::int,
    current_streak = (p_totals->>'current_streak')::int,
    best_streak = (p_totals->>'best_streak')::int
  where wallet = p_wallet;

  return n;
end;
$$;

revoke execute on function settle_wallet(text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function settle_wallet(text, jsonb, jsonb, jsonb) to service_role;

create index if not exists calls_settled_at_idx on calls (settled_at) where status <> 'OPEN';
