-- 0010: tablero de inspiración por categorías (creadoras, tipos de vídeo, edición, miniaturas…) con enlace para volver a verlo
create table if not exists inspirations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null,
  title text not null,
  url text,
  note text,
  created_at timestamptz not null default now()
);
alter table inspirations enable row level security;
drop policy if exists "solo yo" on inspirations;
create policy "solo yo" on inspirations for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on table inspirations to authenticated;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.mcp(text,text,jsonb)'::regprocedure);
  d := replace(d, $r$  when 'disponibilidad' then$r$, $r$  when 'inspiracion' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'categoria', category, 'titulo', title, 'enlace', url, 'nota', note) order by category, created_at) from inspirations where user_id = u), '[]');

  when 'guardar_inspiracion' then
    if a ? 'id' then
      update inspirations set category = coalesce(a->>'categoria', category), title = coalesce(a->>'titulo', title),
        url = case when a ? 'enlace' then a->>'enlace' else url end, note = case when a ? 'nota' then a->>'nota' else note end
      where id = (a->>'id')::uuid and user_id = u;
      return jsonb_build_object('ok', found);
    end if;
    insert into inspirations (user_id, category, title, url, note) values (u, a->>'categoria', a->>'titulo', a->>'enlace', a->>'nota') returning id into v_id;
    return jsonb_build_object('ok', true, 'id', v_id);

  when 'borrar_inspiracion' then
    delete from inspirations where id = (a->>'id')::uuid and user_id = u;
    return jsonb_build_object('ok', found);

  when 'disponibilidad' then$r$);
  execute d;
end $$;
