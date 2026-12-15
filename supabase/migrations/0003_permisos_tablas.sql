-- 0003: los proyectos nuevos de Supabase ya no dan permisos automáticos a las tablas
grant usage on schema public to authenticated;
grant select, insert, update, delete on table videos, steps, skips, ideas, push_subs to authenticated;
notify pgrst, 'reload schema';
