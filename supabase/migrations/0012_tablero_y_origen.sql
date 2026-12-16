-- Tablero con más columnas + de dónde sale cada idea (Alba, Claude o vidIQ)

-- 1) Estados nuevos
alter table videos drop constraint videos_status_check;
drop index if exists videos_una_tablet;
update videos set status = case status
  when 'tablet' then 'edicion'
  when 'en_curso' then case when flow = 'nuevo' then 'planificacion' else 'grabado' end
  when 'programado' then 'listo'
  else status end;
alter table videos add constraint videos_status_check
  check (status in ('idea', 'planificacion', 'grabacion', 'grabado', 'edicion', 'editado', 'listo', 'subido'));
alter table videos alter column status set default 'grabado';
-- En la tablet (en edición) solo cabe uno
create unique index videos_una_tablet on videos (user_id) where status = 'edicion';

-- 2) Origen de las ideas
alter table ideas add column if not exists source text not null default 'alba'
  check (source in ('alba', 'claude', 'vidiq'));
update ideas set source = 'vidiq' where inspiration ilike '%vidiq%';

-- 3) Funciones que usan los estados
do $$
declare d text; n text;
  function_names text[] := array['plan_today(uuid)', 'mcp(text,text,jsonb)'];
  pairs text[][];
  i int;
begin
  -- plan_today
  d := pg_get_functiondef('public.plan_today(uuid)'::regprocedure);
  n := replace(d, $q$status in ('en_curso', 'tablet')$q$, $q$status in ('planificacion', 'grabacion', 'grabado', 'edicion', 'editado')$q$);
  if n = d then raise exception 'plan_today: estados no encontrados'; end if; d := n;
  n := replace(d, $q$(status = 'tablet') desc$q$, $q$(status = 'edicion') desc$q$);
  if n = d then raise exception 'plan_today: orden no encontrado'; end if;
  execute n;

  -- mcp
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  pairs := array[
    array[$q$coalesce(a->>'estado', 'en_curso')$q$, $q$coalesce(a->>'estado', case when f = 'nuevo' then 'planificacion' else 'grabado' end)$q$],
    array[$q$set status = 'programado'
    where v.user_id = u and v.status in ('en_curso', 'tablet')$q$, $q$set status = 'listo'
    where v.user_id = u and v.status in ('planificacion', 'grabacion', 'grabado', 'edicion', 'editado')$q$],
    array[$q$insert into ideas (user_id, idea, description, inspiration, format, season)
    values (u, a->>'idea', a->>'descripcion', a->>'inspiracion', coalesce(a->>'formato', 'Vídeo largo'), coalesce(a->>'estacion', 'Cualquiera'))$q$,
          $q$insert into ideas (user_id, idea, description, inspiration, format, season, source)
    values (u, a->>'idea', a->>'descripcion', a->>'inspiracion', coalesce(a->>'formato', 'Vídeo largo'), coalesce(a->>'estacion', 'Cualquiera'),
            coalesce(a->>'origen', case when coalesce(a->>'inspiracion', '') ilike '%vidiq%' then 'vidiq' else 'claude' end))$q$],
    array[$q$format = coalesce(a->>'formato', format),$q$, $q$format = coalesce(a->>'formato', format),
      source = coalesce(a->>'origen', source),$q$],
    array[$q$'ya_es_video', video_id is not null)$q$, $q$'ya_es_video', video_id is not null, 'origen', source)$q$],
    array[$q$Publica en domingo$q$, $q$Ahora publica en miércoles$q$]
  ];
  for i in 1..array_length(pairs, 1) loop
    n := replace(d, pairs[i][1], pairs[i][2]);
    if n = d then raise exception 'mcp: no encuentro el trozo %', i; end if;
    d := n;
  end loop;
  execute d;
end $$;
