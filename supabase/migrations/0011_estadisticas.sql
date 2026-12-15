-- 0011: estadísticas del canal.
-- Públicas (YouTube Data API, cada día, gratis): yt_channel_daily y yt_video_daily.
-- Privadas (vidIQ, las resume Claude): yt_insights.
alter table videos add column if not exists yt_id text;

create table if not exists yt_channel_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  subscribers int, views bigint, video_count int,
  primary key (user_id, day)
);
create table if not exists yt_video_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  yt_id text not null,
  title text, published_at timestamptz, duration text, thumbnail text,
  views bigint, likes int, comments int,
  primary key (user_id, day, yt_id)
);
create table if not exists yt_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  period_start date, period_end date,
  summary text not null,
  data jsonb,
  created_at timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['yt_channel_daily', 'yt_video_daily', 'yt_insights'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "solo yo" on %I', t);
    execute format('create policy "solo yo" on %I for select using (user_id = auth.uid())', t);
    execute format('grant select on table %I to authenticated', t);
  end loop;
end $$;

-- Lo llama /api/stats (Vercel) con el secreto de los avisos
create or replace function stats_ingest(p_secret text, p_channel jsonb, p_videos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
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
  return jsonb_build_object('ok', true, 'videos', jsonb_array_length(p_videos));
end $$;
revoke all on function stats_ingest(text, jsonb, jsonb) from public, authenticated;
grant execute on function stats_ingest(text, jsonb, jsonb) to anon;

create or replace function stats_call() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if push_secret('push_url') like '\_\_%' then return; end if;
  perform net.http_post(
    url := replace(push_secret('push_url'), '/api/push', '/api/stats'),
    body := jsonb_build_object('secret', push_secret('push_secret')),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 30000);
end $$;
revoke all on function stats_call() from public, anon, authenticated;

-- Cada día a las 7:00 UTC
do $$ begin perform cron.unschedule('yt-hub-stats'); exception when others then null; end $$;
select cron.schedule('yt-hub-stats', '0 7 * * *', $$ select stats_call() $$);

-- Conector: estadísticas para Claude y resúmenes de vidIQ
do $$
declare d text;
begin
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  d := replace(d, $r$  when 'disponibilidad' then$r$, $r$  when 'estadisticas' then
    return jsonb_build_object(
      'canal', (select jsonb_agg(to_jsonb(c) - 'user_id' order by day desc) from (select * from yt_channel_daily where user_id = u order by day desc limit 60) c),
      'videos_hoy', (select jsonb_agg(to_jsonb(x) - 'user_id' order by published_at desc) from yt_video_daily x where user_id = u and day = (select max(day) from yt_video_daily where user_id = u)),
      'resumenes', (select jsonb_agg(jsonb_build_object('desde', period_start, 'hasta', period_end, 'resumen', summary) order by created_at desc) from (select * from yt_insights where user_id = u order by created_at desc limit 5) i));

  when 'guardar_resumen_estadisticas' then
    insert into yt_insights (user_id, period_start, period_end, summary, data)
    values (u, (a->>'desde')::date, (a->>'hasta')::date, a->>'resumen', a->'datos') returning id into v_id;
    return jsonb_build_object('ok', true, 'id', v_id);

  when 'disponibilidad' then$r$);
  execute d;
end $$;
