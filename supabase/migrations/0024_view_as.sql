-- "View as player": admins can preview a calendar exactly as one player sees it
-- (their own per-player quests, names and progress). Everything here is read-only:
-- answers are checked but never saved, and nothing is written for the player.

-- The player's progress on a calendar (same shape as get_my_progress).
create or replace function public.admin_view_as_progress(p_user uuid, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns table (day int, attempts int, solved_at timestamptz, reward text, hint text, badge_letter text, chain_step int,
               gave_up boolean, hint_count int, answer text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
  select
    p.day,
    p.attempts,
    p.solved_at,
    case when p.solved_at is not null then public.personalize(e.reward, p.user_id) end,
    case when p.solved_at is null then public.personalize(public.unlocked_hints(e.hint, p.attempts), p.user_id) end,
    case when p.solved_at is not null then public.day_badge(p.calendar_id, p.day, e.badge_letter) end,
    p.chain_step,
    p.gave_up,
    public.hint_count(e.hint),
    case when p.gave_up or (p.solved_at is not null and e.kind = 'wavelength') then public.revealed_answer(e.kind, e.answers) end
  from public.progress p
  left join lateral public.effective_quest(p.user_id, p.day, p.calendar_id) e on true
  where p.user_id = p_user and p.calendar_id = p_calendar;
end
$$;

-- Days that have a quest for this player (locked days included, so the admin can look ahead).
create or replace function public.admin_view_as_ready(p_user uuid, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns int[]
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return (
    select coalesce(array_agg(d order by d), '{}')
    from generate_series(1, 25) as d
    where exists (select 1 from public.effective_quest(p_user, d, p_calendar))
  );
end
$$;

-- The quest as this player sees it (same shape as get_quest).
create or replace function public.admin_view_as_quest(p_user uuid, p_day int, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  e record;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  select * into e from public.effective_quest(p_user, p_day, p_calendar);
  if not found then
    return null;
  end if;
  return jsonb_build_object('day', p_day, 'title', public.personalize(e.title, p_user), 'kind', e.kind,
                            'content', public.personalize_json(e.content, p_user));
end
$$;

-- Check an answer against this player's quest without saving anything.
-- The caller passes the preview's own step and wrong-try count (same result shape as submit_answer).
create or replace function public.admin_view_as_check(p_user uuid, p_day int, p_answer text, p_step int default 0,
                                                      p_attempts int default 0, p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  e record;
  part record;
  v_step int := coalesce(p_step, 0);
  v_res jsonb;
  v_ok boolean;
  v_next int;
  v_solved boolean;
  v_attempts int;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  select * into e from public.effective_quest(p_user, p_day, p_calendar);
  if not found or coalesce(array_length(e.answers, 1), 0) = 0 then
    raise exception 'This quest isn''t ready yet';
  end if;
  select * into part from public.quest_part(p_user, p_day, v_step, p_calendar);
  v_res := public.check_answer(part.kind, part.answers, p_answer);
  v_ok := (v_res ->> 'correct')::boolean;
  v_next := v_step + case when v_ok then 1 else 0 end;
  v_solved := v_ok and v_next >= coalesce(part.steps, 1);
  v_attempts := coalesce(p_attempts, 0) + case when v_ok then 0 else 1 end;
  return v_res || jsonb_build_object(
    'solved', v_solved,
    'chain_step', case when v_solved then v_step else v_next end,
    'attempts', v_attempts,
    'solved_at', case when v_solved then now() end,
    'gave_up', false,
    'reward', case when v_solved then public.personalize(e.reward, p_user) end,
    'hint', case when not v_solved then public.personalize(public.unlocked_hints(e.hint, v_attempts), p_user) end,
    'hint_count', public.hint_count(e.hint),
    'badge_letter', case when v_solved then e.badge_letter end,
    'answer', null
  );
end
$$;

-- What giving up would show this player (nothing is saved).
create or replace function public.admin_view_as_give_up(p_user uuid, p_day int, p_attempts int default 0,
                                                        p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  e record;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  select * into e from public.effective_quest(p_user, p_day, p_calendar);
  if not found then
    raise exception 'This quest isn''t ready yet';
  end if;
  return jsonb_build_object(
    'correct', true, 'solved', true, 'chain_step', 0, 'attempts', coalesce(p_attempts, 0),
    'solved_at', now(), 'gave_up', true,
    'reward', public.personalize(e.reward, p_user), 'hint', null, 'hint_count', public.hint_count(e.hint),
    'badge_letter', public.day_badge(p_calendar, p_day, e.badge_letter),
    'answer', public.revealed_answer(e.kind, e.answers));
end
$$;

-- Hangman letters and hot & cold taps against this player's quest.
create or replace function public.admin_view_as_hangman(p_user uuid, p_day int, p_letter text, p_step int default null,
                                                        p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns int[]
language plpgsql stable security definer set search_path = ''
as $$
declare
  part record;
  w text;
  l text := lower(left(coalesce(p_letter, ''), 1));
  out int[] := '{}';
  i int;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  select * into part from public.quest_part(p_user, p_day, coalesce(p_step, 0), p_calendar);
  if not found or part.kind <> 'hangman' then
    raise exception 'Not a hangman game';
  end if;
  w := public.normalize_answer(part.answers[1]);
  for i in 1..length(w) loop
    if substr(w, i, 1) = l then
      out := out || (i - 1);
    end if;
  end loop;
  return out;
end
$$;

create or replace function public.admin_view_as_hot_cold(p_user uuid, p_day int, p_x float8, p_y float8, p_step int default null,
                                                         p_calendar uuid default '00000000-0000-0000-0000-000000000001')
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  part record;
  t_x float8; t_y float8; t_r float8; d float8;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  select * into part from public.quest_part(p_user, p_day, coalesce(p_step, 0), p_calendar);
  if not found or part.kind <> 'hotcold' then
    raise exception 'Not a hot & cold game';
  end if;
  t_x := split_part(part.answers[1], ',', 1)::float8;
  t_y := split_part(part.answers[1], ',', 2)::float8;
  t_r := coalesce(nullif(split_part(part.answers[1], ',', 3), '')::float8, 0.06);
  d := sqrt(power(p_x - t_x, 2) + power(p_y - t_y, 2));
  return case
    when d <= t_r then 'found'
    when d <= t_r * 2 then 'boiling'
    when d <= 0.15 then 'hot'
    when d <= 0.28 then 'warm'
    when d <= 0.45 then 'cool'
    else 'cold'
  end;
end
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_view_as_progress(uuid, uuid)',
    'admin_view_as_ready(uuid, uuid)',
    'admin_view_as_quest(uuid, int, uuid)',
    'admin_view_as_check(uuid, int, text, int, int, uuid)',
    'admin_view_as_give_up(uuid, int, int, uuid)',
    'admin_view_as_hangman(uuid, int, text, int, uuid)',
    'admin_view_as_hot_cold(uuid, int, float8, float8, int, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;
