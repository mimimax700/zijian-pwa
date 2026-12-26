alter table public.posts add column if not exists image_url text;
insert into storage.buckets (id, name, public) values ('post-images','post-images',true)
on conflict (id) do update set public = true;
drop policy if exists post_images_public_read on storage.objects;
create policy post_images_public_read on storage.objects for select
  using (bucket_id = 'post-images');
drop policy if exists post_images_insert_own on storage.objects;
create policy post_images_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists post_images_update_own on storage.objects;
create policy post_images_update_own on storage.objects for update to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists post_images_delete_own on storage.objects;
create policy post_images_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
-- v184: column-level grants were missing for the new column, so every
-- insert carrying image_url (even null) failed with permission denied.
grant insert (image_url), update (image_url) on public.posts to authenticated;
-- image-only posts: content may be empty when an image is attached
alter table public.posts drop constraint if exists posts_content_check;
alter table public.posts add constraint posts_content_check
  check (char_length(content) <= 2800 and (char_length(btrim(content)) >= 1 or image_url is not null));
