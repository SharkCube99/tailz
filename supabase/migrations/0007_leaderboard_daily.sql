-- Daily leaderboard: points from calls that settled on a given UTC day.
create or replace function leaderboard_daily(p_day date, p_limit int default 50)
returns table (wallet text, points int, wins int, losses int)
language sql
stable
set search_path = public
as $$
  select c.wallet,
         sum(c.points)::int as points,
         count(*) filter (where c.status = 'WIN')::int as wins,
         count(*) filter (where c.status = 'LOSS')::int as losses
  from calls c
  where c.status <> 'OPEN'
    and c.settled_at >= p_day::timestamptz
    and c.settled_at < (p_day + 1)::timestamptz
  group by c.wallet
  order by points desc, wins desc
  limit p_limit;
$$;

revoke execute on function leaderboard_daily(date, int) from public, anon, authenticated;
grant execute on function leaderboard_daily(date, int) to service_role;
