-- Crowd sentiment: how many locked-in calls said UP vs DOWN for each token on each deck day.
create or replace function crowd_sentiment(p_dates date[])
returns table (deck_date date, mint text, up int, down int)
language sql
stable
set search_path = public
as $$
  select c.deck_date, c.mint,
         count(*) filter (where c.direction = 'UP')::int as up,
         count(*) filter (where c.direction = 'DOWN')::int as down
  from calls c
  where c.deck_date = any(p_dates)
  group by c.deck_date, c.mint;
$$;

revoke execute on function crowd_sentiment(date[]) from public, anon, authenticated;
grant execute on function crowd_sentiment(date[]) to service_role;
