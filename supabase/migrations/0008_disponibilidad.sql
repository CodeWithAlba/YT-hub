-- 0008: disponibilidad especial por día (vacaciones, días con más o menos tiempo)
-- y el plan edita un vídeo detrás de otro (en la tablet solo cabe uno), empezando por el de la tablet.
create table if not exists day_caps (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  minutes int not null check (minutes >= 0),
  note text,
  primary key (user_id, day)
);
alter table day_caps enable row level security;
drop policy if exists "solo yo" on day_caps;
create policy "solo yo" on day_caps for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on table day_caps to authenticated;

create or replace function plan_today(p_user uuid)
returns table (today_step text, today_video text, risk_titles text[])
language plpgsql stable security definer set search_path = public as $$
declare
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  rem int[]; ext int[]; r int[]; x int[];
  v record; s record;
  i int; last_i int; start_i int := 1; mins int; lim int; pass int; fi int; fe boolean; ok boolean; done_today int;
  names text[]; sizes text[]; pi int[]; k int;
  risks text[] := '{}';
  t_step text; t_video text;
begin
  rem := array_fill(0, array[200]); ext := array_fill(0, array[200]);
  for i in 0..199 loop rem[i + 1] := day_cap(hoy + i); ext[i + 1] := extra_cap(hoy + i); end loop;
  for s in select day, minutes from day_caps where user_id = p_user and day >= hoy and day < hoy + 200 loop
    rem[(s.day - hoy) + 1] := s.minutes; ext[(s.day - hoy) + 1] := 0;
  end loop;
  for s in select day from skips where user_id = p_user and day >= hoy and day < hoy + 200 loop
    rem[(s.day - hoy) + 1] := 0; ext[(s.day - hoy) + 1] := 0;
  end loop;
  done_today := coalesce((select sum(step_mins(size)) from steps
    where user_id = p_user and done_at is not null and (done_at at time zone 'Europe/Madrid')::date = hoy), 0)::int;
  rem[1] := greatest(0, rem[1] - done_today); ext[1] := greatest(0, ext[1] - done_today);

  for v in select id, title, publish_date from videos
           where user_id = p_user and status in ('en_curso', 'tablet') and publish_date is not null
           order by (status = 'tablet') desc, publish_date, created_at loop
    select array_agg(name order by idx), array_agg(size order by idx) into names, sizes
      from steps where video_id = v.id and done_at is null;
    if names is null then continue; end if;
    for pass in 1..3 loop
      lim := least(200, case when pass < 3 then (v.publish_date - 2) - hoy + 1 else greatest((v.publish_date - hoy), 1) end);
      r := rem; x := ext; pi := '{}'; last_i := start_i; ok := true;
      for k in 1..array_length(names, 1) loop
        mins := step_mins(sizes[k]); fi := null; fe := false;
        for i in last_i..lim loop
          if r[i] >= mins then fi := i; exit; end if;
          if pass > 1 and x[i] >= mins then fi := i; fe := true; exit; end if;
        end loop;
        if fi is null then ok := false; exit; end if;
        if fe then x[fi] := x[fi] - mins; else r[fi] := r[fi] - mins; end if;
        pi := pi || fi; last_i := fi;
      end loop;
      exit when ok or pass = 3;
    end loop;
    if not ok then risks := array_append(risks, v.title); end if;
    rem := r; ext := x;
    if coalesce(array_length(pi, 1), 0) > 0 then
      start_i := pi[array_length(pi, 1)];
      if pi[1] = 1 and t_step is null then t_step := names[1]; t_video := v.title; end if;
    end if;
  end loop;
  return query select t_step, t_video, risks;
end $$;
revoke all on function plan_today(uuid) from public, anon, authenticated;

-- Conector: leer y cambiar la disponibilidad
do $$
declare d text;
begin
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  d := replace(d, $r$      'riesgo', (select to_jsonb(risk_titles) from plan_today(u))$r$,
    $r$      'riesgo', (select to_jsonb(risk_titles) from plan_today(u)),
      'disponibilidad_especial', coalesce((select jsonb_agg(jsonb_build_object('dia', day, 'minutos', minutes, 'nota', note) order by day) from day_caps where user_id = u and day >= (now() at time zone 'Europe/Madrid')::date), '[]')$r$);
  d := replace(d, $r$  else
    raise exception 'Acción desconocida: %', p_action;$r$,
    $r$  when 'disponibilidad' then
    insert into day_caps (user_id, day, minutes, note)
    select u, (e->>'dia')::date, (e->>'minutos')::int, e->>'nota' from jsonb_array_elements(a->'dias') e
    on conflict (user_id, day) do update set minutes = excluded.minutes, note = excluded.note;
    return jsonb_build_object('ok', true);

  when 'quitar_disponibilidad' then
    delete from day_caps where user_id = u and day in (select (jsonb_array_elements_text(a->'dias'))::date);
    return jsonb_build_object('ok', true);

  else
    raise exception 'Acción desconocida: %', p_action;$r$);
  execute d;
end $$;
