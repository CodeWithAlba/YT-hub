-- 0005: igual que src/lib/plan.ts. Si un vídeo no llega con el ritmo normal, usa el finde
-- (nunca martes) antes de su fecha. Ningún paso se coloca después de que el vídeo salga.
create or replace function extra_cap(d date) returns int language sql immutable set search_path = '' as $$
  select case extract(isodow from d)::int when 6 then 120 when 7 then 120 else 0 end
$$;

create or replace function plan_today(p_user uuid)
returns table (today_step text, today_video text, risk_titles text[])
language plpgsql stable security definer set search_path = public as $$
declare
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  rem int[]; ext int[]; r int[]; x int[];
  v record; s record;
  i int; last_i int; mins int; lim int; pass int; fi int; fe boolean; ok boolean; done_today int;
  names text[]; sizes text[]; pi int[]; pe boolean[]; k int;
  risks text[] := '{}';
  t_step text; t_video text;
begin
  rem := array_fill(0, array[200]); ext := array_fill(0, array[200]);
  for i in 0..199 loop rem[i + 1] := day_cap(hoy + i); ext[i + 1] := extra_cap(hoy + i); end loop;
  for s in select day from skips where user_id = p_user and day >= hoy and day < hoy + 200 loop
    rem[(s.day - hoy) + 1] := 0; ext[(s.day - hoy) + 1] := 0;
  end loop;
  done_today := coalesce((select sum(step_mins(size)) from steps
    where user_id = p_user and done_at is not null and (done_at at time zone 'Europe/Madrid')::date = hoy), 0)::int;
  rem[1] := greatest(0, rem[1] - done_today); ext[1] := greatest(0, ext[1] - done_today);

  for v in select id, title, publish_date from videos
           where user_id = p_user and status in ('en_curso', 'tablet') and publish_date is not null
           order by publish_date, created_at loop
    select array_agg(name order by idx), array_agg(size order by idx) into names, sizes
      from steps where video_id = v.id and done_at is null;
    if names is null then continue; end if;
    -- pasada 1: ritmo normal hasta 2 días antes; 2: + finde; 3: hasta la víspera, lo que quepa (peligra)
    for pass in 1..3 loop
      lim := least(200, case when pass < 3 then (v.publish_date - 2) - hoy + 1 else greatest((v.publish_date - hoy), 1) end);
      r := rem; x := ext; pi := '{}'; pe := '{}'; last_i := 1; ok := true;
      for k in 1..array_length(names, 1) loop
        mins := step_mins(sizes[k]); fi := null; fe := false;
        for i in last_i..lim loop
          if r[i] >= mins then fi := i; exit; end if;
          if pass > 1 and x[i] >= mins then fi := i; fe := true; exit; end if;
        end loop;
        if fi is null then ok := false; exit; end if;
        if fe then x[fi] := x[fi] - mins; else r[fi] := r[fi] - mins; end if;
        pi := pi || fi; pe := pe || fe; last_i := fi;
      end loop;
      exit when ok or pass = 3;
    end loop;
    if not ok then risks := array_append(risks, v.title); end if;
    rem := r; ext := x;
    if coalesce(array_length(pi, 1), 0) > 0 and pi[1] = 1 and t_step is null then t_step := names[1]; t_video := v.title; end if;
  end loop;
  return query select t_step, t_video, risks;
end $$;
revoke all on function plan_today(uuid) from public, anon, authenticated;
