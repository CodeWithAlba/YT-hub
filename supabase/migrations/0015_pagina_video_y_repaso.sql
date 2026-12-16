-- 0015: página de cada vídeo (notas, planes, decisiones), varios vídeos en edición,
-- inspiración por formato y con imágenes, radar con fechas y tamaño del canal

-- 1) Ya no se bloquea tener varios vídeos en edición
drop index if exists videos_una_tablet;

-- 2) Apuntes de cada vídeo
create table if not exists video_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  video_id uuid not null references videos(id) on delete cascade,
  kind text not null default 'nota' check (kind in ('nota', 'plan', 'decision', 'pendiente', 'guion', 'enlace')),
  title text,
  body text not null default '',
  sort int not null default 0,
  source text not null default 'alba' check (source in ('alba', 'claude', 'vidiq')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists video_entries_video on video_entries (video_id, sort, created_at);
alter table video_entries enable row level security;
drop policy if exists "solo yo" on video_entries;
create policy "solo yo" on video_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on table video_entries to authenticated;

-- 3) Inspiración: para vídeo largo, Short o ambos, y con imagen
alter table inspirations add column if not exists format text not null default 'ambos' check (format in ('ambos', 'video', 'short'));
alter table inspirations add column if not exists image_url text;
update inspirations set format = 'short' where title ilike '%Shorts%' or url ilike '%instagram.com/reel%' or url ilike '%/shorts/%';
update inspirations set format = 'video' where category = 'Miniaturas y títulos' and format = 'ambos';

insert into storage.buckets (id, name, public) values ('inspiracion', 'inspiracion', true) on conflict (id) do nothing;
drop policy if exists "inspiracion subir" on storage.objects;
create policy "inspiracion subir" on storage.objects for insert to authenticated with check (bucket_id = 'inspiracion' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "inspiracion borrar" on storage.objects;
create policy "inspiracion borrar" on storage.objects for delete to authenticated using (bucket_id = 'inspiracion' and (storage.foldername(name))[1] = auth.uid()::text);

-- 4) Radar: fecha del vídeo y tamaño del canal (los rellena la API de YouTube)
alter table radar_items add column if not exists ref_date date;
alter table radar_items add column if not exists channel_name text;
alter table radar_items add column if not exists channel_subs int;
alter table radar_items add column if not exists ref_views bigint;

create or replace function stats_pending_radar(p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from push_secret('push_secret') then raise exception 'No autorizado'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'url', url)) from radar_items
    where url ~ '(youtu\.be/|youtube\.com/(watch|shorts|channel))' and (channel_subs is null or (ref_date is null and kind <> 'creadora'))), '[]');
end $$;
revoke all on function stats_pending_radar(text) from public;
grant execute on function stats_pending_radar(text) to anon, authenticated;

create or replace function stats_radar_ingest(p_secret text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from push_secret('push_secret') then raise exception 'No autorizado'; end if;
  update radar_items r set
    ref_date = coalesce(r.ref_date, (e->>'date')::date),
    channel_name = coalesce(e->>'channel', r.channel_name),
    channel_subs = coalesce((e->>'subs')::int, r.channel_subs),
    ref_views = coalesce((e->>'views')::bigint, r.ref_views)
  from jsonb_array_elements(p_items) e
  where r.id = (e->>'id')::uuid;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function stats_radar_ingest(text, jsonb) from public;
grant execute on function stats_radar_ingest(text, jsonb) to anon, authenticated;

-- Radar inicial más coherente: todo con ejemplo concreto
update radar_items set kind = 'video', title = '«Vuelta a la rutina» de ainhoa mrtnz',
  why = 'Gimnasio, organización y novedades de su vida: le fue 4,2 veces mejor que su media. Es de septiembre, pero el formato sirve igual para enero.',
  angle = 'Tu vuelta a la rutina después de las vacaciones, la semana del 4 de enero.'
where title = 'Vuelta a la rutina y resets';
delete from radar_items where title = 'Productividad y buenos hábitos' and url is null;

-- 5) Conector de Claude: página del vídeo, inspiración y radar con los campos nuevos
do $$
declare d text; n text; pairs text[][]; i int;
begin
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  pairs := array[
    array[$q$coalesce(a->>'estado', case when f = 'nuevo' then 'planificacion' else 'grabado' end)$q$,
          $q$coalesce(a->>'estado', 'idea')$q$],
    array[$q$values (u, a->>'titulo', a->>'descripcion', case when f = 'short'$q$,
          $q$values (u, a->>'titulo', coalesce(a->>'descripcion', (select concat_ws(E'\n\n', i.description, i.inspiration) from ideas i where i.id = (a->>'idea_id')::uuid)), case when f = 'short'$q$],
    array[$q$insert into inspirations (user_id, category, title, url, note, source) values (u, a->>'categoria', a->>'titulo', a->>'enlace', a->>'nota', coalesce(a->>'origen', 'claude')) returning id into v_id;$q$,
          $q$insert into inspirations (user_id, category, title, url, note, source, format, image_url) values (u, a->>'categoria', a->>'titulo', a->>'enlace', a->>'nota', coalesce(a->>'origen', 'claude'), coalesce(a->>'formato', 'ambos'), a->>'imagen') returning id into v_id;$q$],
    array[$q$'nota', note, 'origen', source)$q$, $q$'nota', note, 'origen', source, 'formato', format, 'imagen', image_url)$q$],
    array[$q$else note end, source = coalesce(a->>'origen', source)$q$, $q$else note end, source = coalesce(a->>'origen', source), format = coalesce(a->>'formato', format), image_url = case when a ? 'imagen' then a->>'imagen' else image_url end$q$],
    array[$q$insert into radar_items (user_id, week, kind, title, url, why, angle, metric, source)$q$,
          $q$insert into radar_items (user_id, week, kind, title, url, why, angle, metric, source, ref_date, channel_name, channel_subs)$q$],
    array[$q$e->>'titulo', e->>'enlace', e->>'por_que', e->>'como_aportar', e->>'dato', coalesce(e->>'origen', 'claude')$q$,
          $q$e->>'titulo', e->>'enlace', e->>'por_que', e->>'como_aportar', e->>'dato', coalesce(e->>'origen', 'claude'), (e->>'fecha')::date, e->>'canal', (e->>'suscriptores_canal')::int$q$],
    array[$q$'dato', metric, 'origen', source, 'estado', status)$q$, $q$'dato', metric, 'origen', source, 'estado', status, 'fecha', ref_date, 'canal', channel_name, 'suscriptores_canal', channel_subs)$q$],
    array[$q$  when 'disponibilidad' then$q$, $q$  when 'ver_video' then
    return (select jsonb_build_object('id', v.id, 'titulo', v.title, 'descripcion', v.description, 'tipo', v.flow, 'estado', v.status,
      'publica', v.publish_date, 'notas', v.notes, 'aprendido', v.learned,
      'pasos', (select jsonb_agg(jsonb_build_object('id', s.id, 'paso', s.name, 'hecho', s.done_at is not null) order by s.idx) from steps s where s.video_id = v.id),
      'apuntes', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.kind, 'titulo', e.title, 'texto', e.body, 'origen', e.source, 'fecha', e.created_at) order by e.sort, e.created_at) from video_entries e where e.video_id = v.id), '[]'))
      from videos v where v.id = (a->>'id')::uuid and v.user_id = u);

  when 'anotar_video' then
    if a ? 'apunte_id' then
      update video_entries set kind = coalesce(a->>'tipo', kind), title = case when a ? 'titulo' then a->>'titulo' else title end,
        body = coalesce(a->>'texto', body), updated_at = now()
      where id = (a->>'apunte_id')::uuid and user_id = u;
      return jsonb_build_object('ok', found);
    end if;
    insert into video_entries (user_id, video_id, kind, title, body, source, sort)
    values (u, (a->>'video_id')::uuid, coalesce(a->>'tipo', 'nota'), a->>'titulo', coalesce(a->>'texto', ''), coalesce(a->>'origen', 'claude'),
            coalesce((select max(sort) + 1 from video_entries where video_id = (a->>'video_id')::uuid), 0))
    returning id into v_id;
    return jsonb_build_object('ok', true, 'id', v_id);

  when 'borrar_apunte' then
    delete from video_entries where id = (a->>'apunte_id')::uuid and user_id = u;
    return jsonb_build_object('ok', found);

  when 'disponibilidad' then$q$]
  ];
  for i in 1..array_length(pairs, 1) loop
    n := replace(d, pairs[i][1], pairs[i][2]);
    if n = d then raise exception 'mcp: no encuentro el trozo %', i; end if;
    d := n;
  end loop;
  execute d;
end $$;
