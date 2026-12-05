-- Then and now: like riddles, the answer is revealed after giving up.
create or replace function public.revealed_answer(p_kind text, p_answers text[])
returns text language sql immutable set search_path = ''
as $$
  select case when coalesce(p_kind, 'riddle') in ('riddle', 'wordle', 'song', 'anagram', 'treasure', 'morse', 'zoom', 'emoji', 'hangman', 'cipher', 'suspects', 'einstein', 'wavelength', 'plate', 'rebus', 'thennow')
    then p_answers[1] end
$$;
