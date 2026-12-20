-- 字间：限时动态（阅后自动消失）
alter table public.posts add column if not exists expires_at timestamptz;
grant insert (expires_at), update (expires_at) on public.posts to authenticated;
drop policy if exists posts_public_read on public.posts;
create policy posts_public_read on public.posts for select
  using ((visibility = 'public' or auth.uid() = author_id)
     and (expires_at is null or expires_at > now() or auth.uid() = author_id));
notify pgrst, 'reload schema';
