-- 0006: descripción en vídeos e ideas
alter table videos add column if not exists description text;
alter table ideas add column if not exists description text;
notify pgrst, 'reload schema';
