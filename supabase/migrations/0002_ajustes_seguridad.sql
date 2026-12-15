-- 0002: recomendaciones del asesor de seguridad de Supabase
alter function day_cap(date) set search_path = '';
alter function step_mins(text) set search_path = '';
revoke execute on function push_test() from public, anon;
grant execute on function push_test() to authenticated;
