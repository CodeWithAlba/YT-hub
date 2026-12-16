-- Espacio privado para montar Shorts: cada usuaria solo ve su carpeta (uid/...)
insert into storage.buckets (id, name, public, file_size_limit)
values ('shorts', 'shorts', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "shorts: leer lo mío" on storage.objects;
drop policy if exists "shorts: subir lo mío" on storage.objects;
drop policy if exists "shorts: cambiar lo mío" on storage.objects;
drop policy if exists "shorts: borrar lo mío" on storage.objects;

create policy "shorts: leer lo mío" on storage.objects for select to authenticated
  using (bucket_id = 'shorts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "shorts: subir lo mío" on storage.objects for insert to authenticated
  with check (bucket_id = 'shorts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "shorts: cambiar lo mío" on storage.objects for update to authenticated
  using (bucket_id = 'shorts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "shorts: borrar lo mío" on storage.objects for delete to authenticated
  using (bucket_id = 'shorts' and (storage.foldername(name))[1] = auth.uid()::text);
