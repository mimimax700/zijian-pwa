alter table public.posts drop constraint if exists posts_content_check;
alter table public.posts add constraint posts_content_check
  check (char_length(btrim(content)) >= 1 and char_length(btrim(content)) <= 2800);
notify pgrst, 'reload schema';
