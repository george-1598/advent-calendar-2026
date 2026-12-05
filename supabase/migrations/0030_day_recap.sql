-- Day recap: once a player has finished a day, a snapshot of how it went — the game(s),
-- their guesses, time, hints, and how everyone else did (counts only, no names).

create or replace function public.day_recap(p_user uuid, p_day int, p_calendar uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  pr public.progress;
  e record;
  v_solvers int;
  v_rank int;
  v_avg numeric;
begin
  select * into pr from public.progress
    where user_id = p_user and calendar_id = p_calendar and day = p_day;
  if not found or pr.solved_at is null then
    return null; -- only for finished days
  end if;
  select * into e from public.effective_quest(p_user, p_day, p_calendar);

  select count(*), avg(attempts) into v_solvers, v_avg from public.progress
    where calendar_id = p_calendar and day = p_day and solved_at is not null;
  select count(*) into v_rank from public.progress
    where calendar_id = p_calendar and day = p_day and solved_at is not null and solved_at <= pr.solved_at;

  return jsonb_build_object(
    'kind', coalesce(e.kind, 'riddle'),
    'steps', coalesce((select jsonb_agg(p ->> 'kind') from jsonb_array_elements(e.content -> 'parts') p), '[]'::jsonb),
    'unlock_at', public.unlock_at(p_day),
    'solved_at', pr.solved_at,
    'attempts', pr.attempts,
    'gave_up', pr.gave_up,
    'hints_used', least(public.hint_count(e.hint), pr.attempts / 3),
    'hint_count', public.hint_count(e.hint),
    'rank', v_rank,
    'solvers', v_solvers,
    'avg_wrong', round(coalesce(v_avg, 0), 1),
    'guesses', coalesce((
      select jsonb_agg(jsonb_build_object('guess', g.guess, 'correct', g.correct, 'at', g.created_at) order by g.created_at)
      from (select * from public.guess_log gl
            where gl.user_id = p_user and gl.calendar_id = p_calendar and gl.day = p_day
            order by gl.created_at limit 60) g), '[]'::jsonb)
  );
end
$$;
revoke execute on function public.day_recap(uuid, int, uuid) from public, anon, authenticated;

-- The signed-in player's recap.
create or replace function public.my_day_recap(p_day int, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case when auth.uid() is null then null else public.day_recap(auth.uid(), p_day, p_calendar) end
$$;
revoke execute on function public.my_day_recap(int, uuid) from public, anon;
grant execute on function public.my_day_recap(int, uuid) to authenticated;

-- An admin previewing a player ("View as player").
create or replace function public.admin_view_as_recap(p_user uuid, p_day int, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return public.day_recap(p_user, p_day, p_calendar);
end
$$;
revoke execute on function public.admin_view_as_recap(uuid, int, uuid) from public, anon;
grant execute on function public.admin_view_as_recap(uuid, int, uuid) to authenticated;
