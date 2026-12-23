-- Ladder 7: a fixed-window rate limit shared by every server instance.
-- State lives in an UNEXPOSED schema; the only door is one function that only the
-- server (service_role) may call. One statement per hit: the upsert takes a row lock,
-- so two instances hitting the same key at the same moment are serialised, never lost.
create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.rate_hits (
  key          text        not null,
  window_start timestamptz not null,
  count        int         not null default 1,
  primary key (key, window_start)
);

create or replace function public.rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns table (allowed boolean, hits int, retry_after int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count  int;
begin
  insert into private.rate_hits as r (key, window_start) values (p_key, v_window)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  -- cheap housekeeping: about 1 call in 100 deletes windows older than a day
  if random() < 0.01 then
    delete from private.rate_hits where window_start < now() - interval '1 day';
  end if;

  return query select v_count <= p_limit,
                      v_count,
                      greatest(1, ceil(extract(epoch from (v_window + make_interval(secs => p_window_seconds) - now()))))::int;
end;
$$;

revoke execute on function public.rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;
