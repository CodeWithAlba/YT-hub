-- 0007: el conector de Claude (MCP). /api/mcp llama a mcp(clave, acción, datos).
-- La clave vive en app_secrets ('mcp_key') y va en la URL del conector.

create or replace function mcp_steps(p_flow text) returns table (idx int, name text, size text)
language sql immutable set search_path = '' as $$
  select (o - 1)::int, n, s from unnest(
    case p_flow
      when 'nuevo' then array['Plan y lista de planos','Grabar','Revisar y marcar clips','Rough cut','Voz en off','Música y texto','Pasada final','Miniatura, título y descripción','Programar']
      when 'short' then array['Elegir o grabar el clip','Montar en vertical con texto','Título y programar']
      else array['Revisar y marcar clips','Plan del vídeo','Rough cut','Voz en off','Música y texto','Pasada final','Miniatura, título y descripción','Programar'] end,
    case p_flow
      when 'nuevo' then array['ratito','tarde','tarde','tarde','ratito','tarde','ratito','ratito','ratito']
      when 'short' then array['ratito','ratito','ratito']
      else array['tarde','ratito','tarde','ratito','tarde','ratito','ratito','ratito'] end
  ) with ordinality as t(n, s, o)
$$;

create or replace function mcp(p_key text, p_action text, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u uuid := (select id from auth.users order by created_at limit 1);
  a jsonb := coalesce(p_args, '{}');
  v_id uuid; r jsonb; f text;
begin
  if p_key is null or p_key is distinct from push_secret('mcp_key') then raise exception 'No autorizado'; end if;
  if u is null then raise exception 'Aún no hay cuenta creada en YT Hub'; end if;

  case p_action
  when 'resumen' then
    return jsonb_build_object(
      'hoy', (now() at time zone 'Europe/Madrid')::date,
      'ritmo', 'Lunes y jueves: ratito de 30 min (si le apetece). Martes: nunca. Miércoles: tarde larga (2 h). Viernes: cierre en la cafetería (2 h) y dejar programado. Finde: solo si hace falta. Publica en domingo; el deadline es dejarlo programado 2 días antes.',
      'videos', coalesce((select jsonb_agg(jsonb_build_object(
          'id', v.id, 'titulo', v.title, 'descripcion', v.description, 'tipo', v.flow, 'estado', v.status,
          'publica', v.publish_date, 'notas', v.notes, 'aprendido', v.learned,
          'pasos', (select jsonb_agg(jsonb_build_object('id', s.id, 'paso', s.name, 'duracion', s.size, 'hecho', s.done_at is not null) order by s.idx) from steps s where s.video_id = v.id)
        ) order by v.publish_date nulls last, v.created_at) from videos v where v.user_id = u), '[]'),
      'hoy_no', coalesce((select jsonb_agg(jsonb_build_object('dia', day, 'motivo', reason, 'nota', note) order by day) from skips where user_id = u and day >= (now() at time zone 'Europe/Madrid')::date - 30), '[]'),
      'ideas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'idea', idea, 'descripcion', description, 'inspiracion', inspiration, 'formato', format, 'estacion', season, 'fecha', created_on, 'ya_es_video', video_id is not null) order by created_at desc) from ideas where user_id = u), '[]'),
      'riesgo', (select to_jsonb(risk_titles) from plan_today(u))
    );

  when 'crear_video' then
    f := coalesce(a->>'tipo', 'grabado');
    if f not in ('grabado', 'nuevo', 'short') then raise exception 'tipo debe ser grabado, nuevo o short'; end if;
    insert into videos (user_id, title, description, kind, flow, status, publish_date, notes, idea_id)
    values (u, a->>'titulo', a->>'descripcion', case when f = 'short' then 'short' else 'largo' end, f,
            coalesce(a->>'estado', 'en_curso'), (a->>'publica')::date, a->>'notas', (a->>'idea_id')::uuid)
    returning id into v_id;
    insert into steps (user_id, video_id, idx, name, size) select u, v_id, m.idx, m.name, m.size from mcp_steps(f) m;
    if a ? 'idea_id' then update ideas set video_id = v_id where id = (a->>'idea_id')::uuid and user_id = u; end if;
    return jsonb_build_object('ok', true, 'id', v_id);

  when 'actualizar_video' then
    update videos set
      title = coalesce(a->>'titulo', title),
      description = case when a ? 'descripcion' then a->>'descripcion' else description end,
      status = coalesce(a->>'estado', status),
      publish_date = case when a ? 'publica' then (a->>'publica')::date else publish_date end,
      notes = case when a ? 'notas' then a->>'notas' else notes end,
      learned = case when a ? 'aprendido' then a->>'aprendido' else learned end
    where id = (a->>'id')::uuid and user_id = u;
    if not found then raise exception 'No encuentro ese vídeo'; end if;
    return jsonb_build_object('ok', true);

  when 'borrar_video' then
    delete from videos where id = (a->>'id')::uuid and user_id = u;
    return jsonb_build_object('ok', found);

  when 'marcar_pasos' then
    update steps set done_at = case when coalesce((a->>'hecho')::boolean, true) then coalesce(done_at, now()) else null end
    where user_id = u and id in (select (jsonb_array_elements_text(a->'ids'))::uuid);
    -- Si un vídeo tiene todos los pasos hechos, pasa a programado
    update videos v set status = 'programado'
    where v.user_id = u and v.status in ('en_curso', 'tablet')
      and exists (select 1 from steps s where s.video_id = v.id)
      and not exists (select 1 from steps s where s.video_id = v.id and s.done_at is null);
    return jsonb_build_object('ok', true);

  when 'hoy_no' then
    insert into skips (user_id, day, reason, note) values (u, coalesce((a->>'dia')::date, (now() at time zone 'Europe/Madrid')::date), coalesce(a->>'motivo', 'Sin motivo'), a->>'nota')
    on conflict (user_id, day) do update set reason = excluded.reason, note = excluded.note;
    return jsonb_build_object('ok', true);

  when 'quitar_hoy_no' then
    delete from skips where user_id = u and day = (a->>'dia')::date;
    return jsonb_build_object('ok', found);

  when 'crear_idea' then
    insert into ideas (user_id, idea, description, inspiration, format, season)
    values (u, a->>'idea', a->>'descripcion', a->>'inspiracion', coalesce(a->>'formato', 'Vídeo largo'), coalesce(a->>'estacion', 'Cualquiera'))
    returning id into v_id;
    return jsonb_build_object('ok', true, 'id', v_id);

  when 'actualizar_idea' then
    update ideas set
      idea = coalesce(a->>'idea', idea),
      description = case when a ? 'descripcion' then a->>'descripcion' else description end,
      inspiration = case when a ? 'inspiracion' then a->>'inspiracion' else inspiration end,
      format = coalesce(a->>'formato', format),
      season = coalesce(a->>'estacion', season)
    where id = (a->>'id')::uuid and user_id = u;
    if not found then raise exception 'No encuentro esa idea'; end if;
    return jsonb_build_object('ok', true);

  when 'borrar_idea' then
    delete from ideas where id = (a->>'id')::uuid and user_id = u;
    return jsonb_build_object('ok', found);

  else
    raise exception 'Acción desconocida: %', p_action;
  end case;
end $$;
revoke all on function mcp(text, text, jsonb) from public, authenticated;
grant execute on function mcp(text, text, jsonb) to anon;
