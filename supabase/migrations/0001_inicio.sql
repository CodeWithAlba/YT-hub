-- YT Hub · 0001: vídeos, pasos, "hoy no", ideas y avisos.
-- Pegar en Supabase › SQL Editor y ejecutar (la versión con los secretos rellenos te la paso aparte).

-- ── Vídeos ──
create table if not exists videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  kind text not null default 'largo' check (kind in ('largo', 'short')),
  flow text not null default 'grabado' check (flow in ('grabado', 'nuevo', 'short')),
  status text not null default 'en_curso' check (status in ('en_curso', 'tablet', 'programado', 'subido')),
  publish_date date,
  notes text,
  learned text,
  idea_id uuid,
  created_at timestamptz not null default now()
);
-- Solo un vídeo "en la tablet" a la vez (por el espacio)
create unique index if not exists videos_una_tablet on videos (user_id) where status = 'tablet';

-- ── Pasos de cada vídeo (la checklist) ──
create table if not exists steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  video_id uuid not null references videos(id) on delete cascade,
  idx int not null,
  name text not null,
  size text not null default 'ratito' check (size in ('ratito', 'tarde')),
  done_at timestamptz
);
create index if not exists steps_video on steps (video_id, idx);

-- ── "Hoy no": el plan se recoloca solo y queda el motivo ──
create table if not exists skips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  reason text not null,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

-- ── Banco de ideas ──
create table if not exists ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_on date not null default (now() at time zone 'Europe/Madrid')::date,
  idea text not null,
  inspiration text,
  format text,
  season text,
  video_id uuid references videos(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ── Avisos (Web Push) ──
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create table if not exists push_log (user_id uuid not null, day date not null, slot text not null, primary key (user_id, day, slot));

-- ── Seguridad: cada fila es solo tuya ──
do $$
declare t text;
begin
  foreach t in array array['videos', 'steps', 'skips', 'ideas', 'push_subs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "solo yo" on %I', t);
    execute format('create policy "solo yo" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
alter table push_log enable row level security;

-- Secretos (nadie los puede leer desde la app: RLS sin políticas)
create table if not exists app_secrets (name text primary key, value text not null);
alter table app_secrets enable row level security;
insert into app_secrets (name, value) values
  ('push_secret', '__PUSH_SECRET__'),
  ('vapid_jwk', '__VAPID_JWK__'),
  ('vapid_pub', '__VAPID_PUB__'),
  ('push_url', '__PUSH_URL__')
on conflict (name) do update set value = excluded.value;

create or replace function push_secret(n text) returns text language sql stable security definer set search_path = public as
$$ select value from app_secrets where name = n $$;
revoke all on function push_secret(text) from public, anon, authenticated;

-- ── El ritmo (igual que en src/lib/plan.ts) ──
-- Minutos por día: lunes y jueves un ratito opcional, miércoles tarde larga, viernes cierre en la cafetería.
create or replace function day_cap(d date) returns int language sql immutable as $$
  select case extract(isodow from d)::int when 1 then 30 when 3 then 120 when 4 then 30 when 5 then 120 else 0 end
$$;
create or replace function step_mins(s text) returns int language sql immutable as $$
  select case s when 'tarde' then 90 else 30 end
$$;

-- Reparte los pasos pendientes desde hoy (igual que la app) y devuelve
-- qué toca hoy y qué vídeos no llegan a su viernes.
create or replace function plan_today(p_user uuid)
returns table (today_step text, today_video text, risk_titles text[])
language plpgsql stable security definer set search_path = public as $$
declare
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  rem int[];
  v record; s record;
  i int; last_i int; mins int; found_i int;
  risks text[] := '{}';
  t_step text; t_video text;
begin
  rem := array_fill(0, array[200]);
  for i in 0..199 loop rem[i + 1] := day_cap(hoy + i); end loop;
  -- Días con "hoy no" no cuentan
  for s in select day from skips where user_id = p_user and day >= hoy and day < hoy + 200 loop
    rem[(s.day - hoy) + 1] := 0;
  end loop;
  -- Lo que ya hiciste hoy gasta el hueco de hoy
  rem[1] := greatest(0, rem[1] - coalesce((select sum(step_mins(size)) from steps
    where user_id = p_user and done_at is not null and (done_at at time zone 'Europe/Madrid')::date = hoy), 0)::int);

  for v in select id, title, publish_date from videos
           where user_id = p_user and status in ('en_curso', 'tablet') and publish_date is not null
           order by publish_date, created_at loop
    last_i := 1;
    for s in select name, size from steps where video_id = v.id and done_at is null order by idx loop
      mins := step_mins(s.size);
      found_i := null;
      for i in last_i..200 loop
        if rem[i] >= mins then found_i := i; exit; end if;
      end loop;
      if found_i is null then risks := array_append(risks, v.title); exit; end if;
      rem[found_i] := rem[found_i] - mins;
      last_i := found_i;
      if found_i = 1 and t_step is null then t_step := s.name; t_video := v.title; end if;
      if hoy + (found_i - 1) > v.publish_date - 2 and not (v.title = any (risks)) then risks := array_append(risks, v.title); end if;
    end loop;
  end loop;
  return query select t_step, t_video, risks;
end $$;
revoke all on function plan_today(uuid) from public, anon, authenticated;

-- Avisos que tocan ahora. kind: 'slot' (cron cada 30 min) o 'test' (ref = usuaria)
create or replace function push_due(p_secret text, p_kind text default 'slot', p_ref uuid default null, p_test text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  now_l timestamp := now() at time zone 'Europe/Madrid';
  hoy date := now_l::date;
  msgs jsonb := '[]';
  u record; p record;
  dow int := extract(isodow from hoy)::int;
  r text;
begin
  if p_secret is distinct from push_secret('push_secret') then raise exception 'No autorizado'; end if;

  if p_kind = 'slot' then
    -- Solo a las 17:30, hora de Madrid
    if not (extract(hour from now_l) = 17 and extract(minute from now_l) >= 30) then
      return json_build_object('vapid', null, 'messages', '[]'::json);
    end if;
    for u in select distinct user_id from push_subs loop
      if exists (select 1 from push_log where user_id = u.user_id and day = hoy and slot = 'tarde') then continue; end if;
      select * into p from plan_today(u.user_id);
      -- "Hoy toca": miércoles y viernes (si no has dicho "hoy no")
      if dow in (3, 5) and p.today_step is not null then
        msgs := msgs || coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'tag', 'hoy',
          'title', case when dow = 5 then 'Sesión de cierre ☕' else 'Hoy toca 🩷' end,
          'body', p.today_step || ' · ' || p.today_video)) from push_subs s where s.user_id = u.user_id), '[]');
      end if;
      -- Fecha en peligro (como mucho un aviso al día)
      foreach r in array coalesce(p.risk_titles, '{}') loop
        msgs := msgs || coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'tag', 'riesgo',
          'title', 'Ojo con «' || r || '»',
          'body', 'Así no llega a su viernes. Abre YT Hub y elige: apretar un poco o plan B.')) from push_subs s where s.user_id = u.user_id), '[]');
        exit;
      end loop;
      insert into push_log values (u.user_id, hoy, 'tarde') on conflict do nothing;
    end loop;
  elsif p_kind = 'test' then
    msgs := coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'tag', 'prueba',
      'title', 'YT Hub', 'body', '¡Los avisos funcionan! 🩷')) from push_subs s where s.user_id = p_ref), '[]');
  end if;

  return json_build_object(
    'vapid', json_build_object('jwk', push_secret('vapid_jwk')::json, 'pub', push_secret('vapid_pub'), 'subject', 'mailto:avisos@yt-hub.app'),
    'messages', coalesce(msgs, '[]'));
end $$;
grant execute on function push_due(text, text, uuid, text) to anon;

-- Suscripciones que ya no existen (el móvil quitó el permiso)
create or replace function push_gone(p_secret text, p_endpoints text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from push_secret('push_secret') then raise exception 'No autorizado'; end if;
  delete from push_subs where endpoint = any (p_endpoints);
end $$;
grant execute on function push_gone(text, text[]) to anon;

-- Llamada a Vercel (la usan el cron y la prueba)
create or replace function push_call(p_kind text, p_ref uuid default null) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if push_secret('push_url') like '\_\_%' then return; end if; -- aún sin desplegar
  perform net.http_post(
    url := push_secret('push_url'),
    body := jsonb_build_object('secret', push_secret('push_secret'), 'kind', p_kind, 'ref', p_ref),
    headers := '{"Content-Type": "application/json"}'::jsonb);
end $$;
revoke all on function push_call(text, uuid) from public, anon, authenticated;

-- Botón "Enviar prueba" de Ajustes
create or replace function push_test() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'No autorizado'; end if;
  perform push_call('test', auth.uid());
end $$;
grant execute on function push_test() to authenticated;

-- Cada 30 minutos: push_due decide si toca (17:30 hora de Madrid, también con el cambio de hora)
do $$ begin perform cron.unschedule('yt-hub-avisos'); exception when others then null; end $$;
select cron.schedule('yt-hub-avisos', '0,30 * * * *', $$ select push_call('slot') $$);

notify pgrst, 'reload schema';
