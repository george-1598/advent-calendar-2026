-- Doors open 2.5 hours before midnight: Dec <day>'s door opens at 21:30 Bucharest
-- time on the evening before. (Keep in sync with unlockAt in src/lib/time.ts.)
create or replace function public.unlock_at(p_day int)
returns timestamptz
language sql stable
set search_path = ''
as $$
  select make_timestamptz(2026, 12, p_day, 0, 0, 0, 'Europe/Bucharest') - interval '2 hours 30 minutes'
$$;
