-- 0013: inspiración con origen y enlaces, comentarios del canal, radar de tendencias y Mi canal con formatos

-- 1) Inspiración: de quién es cada cosa
alter table inspirations add column if not exists source text not null default 'alba'
  check (source in ('alba', 'claude', 'vidiq'));
update inspirations set source = 'vidiq'
 where title ilike any (array['Clara Alcaraz%', 'By Palomy%', 'Blondiemuser%', 'Claudia Velvet%', '%KANNRROK%', '%de Aixa%',
                              '%Gloria Journal%', '%ainhoa mrtnz%', '%Lucía Periáñez%']);

-- Aloma Bye e Irene Nortes, cada una en su fila
do $$
declare r record;
begin
  select * into r from inspirations where title = 'Aloma Bye e Irene Nortes';
  if found then
    update inspirations set title = 'Aloma Bye', note = 'Libros, pelis y viajes. Títulos originales en español con mucha emoción. Más whimsy que yo.' where id = r.id;
    insert into inspirations (user_id, category, title, note, source, created_at)
    values (r.user_id, r.category, 'Irene Nortes', 'Libros, pelis y viajes. Títulos con emoción y unas miniaturas preciosas: mi referencia principal.', 'alba', r.created_at + interval '1 second');
  end if;
end $$;

-- 2) Comentarios del canal (YouTube Data API, públicos)
create table if not exists yt_comments (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  video_id text, video_title text,
  author text, author_image text,
  body text,
  published_at timestamptz,
  likes int default 0, replies int default 0,
  answered boolean not null default false,
  seen_at timestamptz,
  primary key (user_id, id)
);
alter table yt_comments enable row level security;
drop policy if exists "solo yo" on yt_comments;
create policy "solo yo" on yt_comments for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, update on table yt_comments to authenticated;

-- 3) Radar de tendencias
create table if not exists radar_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week date not null default (date_trunc('week', now() at time zone 'Europe/Madrid'))::date,
  kind text not null default 'tema' check (kind in ('tema', 'video', 'creadora', 'formato')),
  title text not null,
  url text,
  why text,
  angle text,
  metric text,
  source text not null default 'claude' check (source in ('alba', 'claude', 'vidiq')),
  status text not null default 'nuevo' check (status in ('nuevo', 'guardado', 'descartado')),
  created_at timestamptz not null default now()
);
alter table radar_items enable row level security;
drop policy if exists "solo yo" on radar_items;
create policy "solo yo" on radar_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on table radar_items to authenticated;

-- 4) Mi canal: cada sección con su forma de pintarse
alter table canal_sections add column if not exists layout text not null default 'lista'
  check (layout in ('texto', 'lista', 'fichas', 'sino', 'pasos', 'checklist', 'etiquetas'));

-- 5) Estadísticas: ahora también comentarios y enlaces de creadoras
drop function if exists stats_ingest(text, jsonb, jsonb);
create or replace function stats_ingest(p_secret text, p_channel jsonb, p_videos jsonb, p_comments jsonb default '[]', p_creators jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u uuid := (select id from auth.users order by created_at limit 1);
  hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if p_secret is distinct from push_secret('push_secret') then raise exception 'No autorizado'; end if;
  insert into yt_channel_daily (user_id, day, subscribers, views, video_count)
  values (u, hoy, (p_channel->>'subscribers')::int, (p_channel->>'views')::bigint, (p_channel->>'videos')::int)
  on conflict (user_id, day) do update set subscribers = excluded.subscribers, views = excluded.views, video_count = excluded.video_count;
  insert into yt_video_daily (user_id, day, yt_id, title, published_at, duration, thumbnail, views, likes, comments)
  select u, hoy, e->>'id', e->>'title', (e->>'publishedAt')::timestamptz, e->>'duration', e->>'thumbnail',
         (e->>'views')::bigint, (e->>'likes')::int, (e->>'comments')::int
  from jsonb_array_elements(p_videos) e
  on conflict (user_id, day, yt_id) do update set title = excluded.title, views = excluded.views, likes = excluded.likes, comments = excluded.comments, thumbnail = excluded.thumbnail, duration = excluded.duration;

  insert into yt_comments (user_id, id, video_id, video_title, author, author_image, body, published_at, likes, replies, answered, seen_at)
  select u, e->>'id', e->>'videoId', e->>'videoTitle', e->>'author', e->>'authorImage', e->>'text', (e->>'publishedAt')::timestamptz,
         coalesce((e->>'likes')::int, 0), coalesce((e->>'replies')::int, 0), coalesce((e->>'answered')::boolean, false),
         -- la primera vez que llegan, los antiguos (más de 3 días) no cuentan como nuevos
         case when (e->>'publishedAt')::timestamptz < now() - interval '3 days'
                   and not exists (select 1 from yt_comments c where c.user_id = u) then now() end
  from jsonb_array_elements(p_comments) e
  on conflict (user_id, id) do update set likes = excluded.likes, replies = excluded.replies,
    answered = yt_comments.answered or excluded.answered, body = excluded.body, video_title = excluded.video_title;

  update inspirations i set url = e->>'url'
  from jsonb_array_elements(p_creators) e
  where i.id = (e->>'id')::uuid and i.url is null and coalesce(e->>'url', '') <> '';

  return jsonb_build_object('ok', true, 'videos', jsonb_array_length(p_videos), 'comentarios', jsonb_array_length(p_comments));
end $$;
revoke all on function stats_ingest(text, jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function stats_ingest(text, jsonb, jsonb, jsonb, jsonb) to anon, authenticated;

-- Creadoras de YouTube que aún no tienen enlace (para buscar su canal)
create or replace function stats_pending_creators(p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from push_secret('push_secret') then raise exception 'No autorizado'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title)) from inspirations
    where category = 'Creadoras' and url is null and title not ilike '%tiktok%'), '[]');
end $$;
revoke all on function stats_pending_creators(text) from public;
grant execute on function stats_pending_creators(text) to anon, authenticated;

-- Cada 3 horas, para que los comentarios lleguen pronto
select cron.unschedule('yt-hub-stats');
select cron.schedule('yt-hub-stats', '20 */3 * * *', $$ select stats_call() $$);

-- 6) Conector de Claude: radar, comentarios, origen en inspiración y formato de secciones
do $$
declare d text; n text; pairs text[][]; i int;
begin
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  pairs := array[
    array[$q$insert into inspirations (user_id, category, title, url, note) values (u, a->>'categoria', a->>'titulo', a->>'enlace', a->>'nota') returning id into v_id;$q$,
          $q$insert into inspirations (user_id, category, title, url, note, source) values (u, a->>'categoria', a->>'titulo', a->>'enlace', a->>'nota', coalesce(a->>'origen', 'claude')) returning id into v_id;$q$],
    array[$q$jsonb_build_object('id', id, 'categoria', category, 'titulo', title, 'enlace', url, 'nota', note)$q$,
          $q$jsonb_build_object('id', id, 'categoria', category, 'titulo', title, 'enlace', url, 'nota', note, 'origen', source)$q$],
    array[$q$url = case when a ? 'enlace' then a->>'enlace' else url end, note = case when a ? 'nota' then a->>'nota' else note end$q$,
          $q$url = case when a ? 'enlace' then a->>'enlace' else url end, note = case when a ? 'nota' then a->>'nota' else note end, source = coalesce(a->>'origen', source)$q$],
    array[$q$jsonb_build_object('id', id, 'emoji', emoji, 'titulo', title, 'contenido', body)$q$,
          $q$jsonb_build_object('id', id, 'emoji', emoji, 'titulo', title, 'contenido', body, 'formato', layout)$q$],
    array[$q$body = coalesce(a->>'contenido', body), updated_at = now()$q$,
          $q$body = coalesce(a->>'contenido', body), layout = coalesce(a->>'formato', layout), updated_at = now()$q$],
    array[$q$insert into canal_sections (user_id, sort, emoji, title, body)
    values (u, coalesce((select max(sort) + 1 from canal_sections where user_id = u), 0), a->>'emoji', a->>'titulo', coalesce(a->>'contenido', ''))$q$,
          $q$insert into canal_sections (user_id, sort, emoji, title, body, layout)
    values (u, coalesce((select max(sort) + 1 from canal_sections where user_id = u), 0), a->>'emoji', a->>'titulo', coalesce(a->>'contenido', ''), coalesce(a->>'formato', 'lista'))$q$],
    array[$q$  when 'disponibilidad' then$q$, $q$  when 'radar' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'semana', week, 'tipo', kind, 'titulo', title, 'enlace', url, 'por_que', why,
      'como_aportar', angle, 'dato', metric, 'origen', source, 'estado', status) order by week desc, created_at)
      from radar_items where user_id = u and week >= (now() at time zone 'Europe/Madrid')::date - 70), '[]');

  when 'guardar_radar' then
    insert into radar_items (user_id, week, kind, title, url, why, angle, metric, source)
    select u, coalesce((e->>'semana')::date, (date_trunc('week', now() at time zone 'Europe/Madrid'))::date), coalesce(e->>'tipo', 'tema'),
           e->>'titulo', e->>'enlace', e->>'por_que', e->>'como_aportar', e->>'dato', coalesce(e->>'origen', 'claude')
    from jsonb_array_elements(a->'items') e;
    return jsonb_build_object('ok', true, 'guardados', jsonb_array_length(a->'items'));

  when 'borrar_radar' then
    delete from radar_items where id = (a->>'id')::uuid and user_id = u;
    return jsonb_build_object('ok', found);

  when 'comentarios' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'video', video_title, 'autor', author, 'texto', body, 'fecha', published_at,
      'contestado', answered, 'visto', seen_at is not null) order by published_at desc)
      from (select * from yt_comments where user_id = u order by published_at desc limit 50) c), '[]');

  when 'disponibilidad' then$q$]
  ];
  for i in 1..array_length(pairs, 1) loop
    n := replace(d, pairs[i][1], pairs[i][2]);
    if n = d then raise exception 'mcp: no encuentro el trozo %', i; end if;
    d := n;
  end loop;
  execute d;
end $$;
