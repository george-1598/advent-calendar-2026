-- Reset one player's day so they have to play it again: their progress and guesses
-- for that day are removed, and the reset is remembered so their device can also
-- forget any half-played board it saved for that day.

create table if not exists public.day_resets (
  user_id uuid not null references auth.users on delete cascade,
  calendar_id uuid not null,
  day int not null check (day between 1 and 25),
  reset_at timestamptz not null default now(),
  primary key (user_id, calendar_id, day)
);
alter table public.day_resets enable row level security;
revoke all on public.day_resets from anon, authenticated;

-- The calendar's editor (the admin for the main calendar, the creator for their own) resets a player's day.
create or replace function public.admin_reset_day(p_user uuid, p_day int, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_edit(p_calendar) then
    raise exception 'Only the calendar''s creator can reset a day';
  end if;
  if p_day not between 1 and 25 then
    raise exception 'Day must be 1–25';
  end if;
  delete from public.progress where user_id = p_user and calendar_id = p_calendar and day = p_day;
  delete from public.guess_log where user_id = p_user and calendar_id = p_calendar and day = p_day;
  insert into public.day_resets (user_id, calendar_id, day) values (p_user, p_calendar, p_day)
    on conflict (user_id, calendar_id, day) do update set reset_at = now();
end
$$;
revoke execute on function public.admin_reset_day(uuid, int, uuid) from public, anon;
grant execute on function public.admin_reset_day(uuid, int, uuid) to authenticated;

-- The signed-in player's resets on a calendar, so their device can clear saved boards.
create or replace function public.my_day_resets(p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', r.day, 'reset_at', r.reset_at)), '[]'::jsonb)
  from public.day_resets r
  where r.user_id = auth.uid() and r.calendar_id = p_calendar
$$;
revoke execute on function public.my_day_resets(uuid) from public, anon;
grant execute on function public.my_day_resets(uuid) to authenticated;
