-- 0009: pantalla "Canal": la identidad del canal (nicho, pilares, tono, referencias…) en secciones editables
create table if not exists canal_sections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sort int not null default 0,
  emoji text,
  title text not null,
  body text not null default '',
  updated_at timestamptz not null default now()
);
alter table canal_sections enable row level security;
drop policy if exists "solo yo" on canal_sections;
create policy "solo yo" on canal_sections for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on table canal_sections to authenticated;

-- Conector: leer y editar secciones del canal
do $$
declare d text;
begin
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  d := replace(d, $r$  when 'disponibilidad' then$r$, $r$  when 'canal' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'emoji', emoji, 'titulo', title, 'contenido', body) order by sort) from canal_sections where user_id = u), '[]');

  when 'guardar_seccion_canal' then
    if a ? 'id' then
      update canal_sections set title = coalesce(a->>'titulo', title), emoji = coalesce(a->>'emoji', emoji), body = coalesce(a->>'contenido', body), updated_at = now()
      where id = (a->>'id')::uuid and user_id = u;
      return jsonb_build_object('ok', found);
    end if;
    insert into canal_sections (user_id, sort, emoji, title, body)
    values (u, coalesce((select max(sort) + 1 from canal_sections where user_id = u), 0), a->>'emoji', a->>'titulo', coalesce(a->>'contenido', ''))
    returning id into v_id;
    return jsonb_build_object('ok', true, 'id', v_id);

  when 'disponibilidad' then$r$);
  execute d;
end $$;
