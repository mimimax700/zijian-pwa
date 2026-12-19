-- 字间：关注 / 收藏 / 通知
-- 在 Supabase 控制台的 SQL Editor 中整段运行一次即可（可重复运行）。

-- 关注关系
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- 收藏
create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- 通知（由触发器写入，前端只读 + 标记已读）
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('like','repost','reply','follow')),
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.follows enable row level security;
alter table public.bookmarks enable row level security;
alter table public.notifications enable row level security;

drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select using (true);
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert with check (auth.uid() = follower_id);
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete using (auth.uid() = follower_id);

drop policy if exists bookmarks_select on public.bookmarks;
create policy bookmarks_select on public.bookmarks for select using (auth.uid() = user_id);
drop policy if exists bookmarks_insert on public.bookmarks;
create policy bookmarks_insert on public.bookmarks for insert with check (auth.uid() = user_id);
drop policy if exists bookmarks_delete on public.bookmarks;
create policy bookmarks_delete on public.bookmarks for delete using (auth.uid() = user_id);

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select using (auth.uid() = user_id);
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
grant select, update on public.notifications to authenticated;

-- 通知写入函数（绕过 RLS，仅供触发器调用）
create or replace function public.notify_user(recipient uuid, actor uuid, ntype text, pid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if recipient is null or actor is null or recipient = actor then
    return;
  end if;
  insert into public.notifications (user_id, actor_id, type, post_id)
  values (recipient, actor, ntype, pid);
end;
$$;

create or replace function public.on_post_like_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_user(
    (select author_id from public.posts where id = new.post_id),
    new.user_id, 'like', new.post_id);
  return new;
end;
$$;
drop trigger if exists post_likes_notify on public.post_likes;
create trigger post_likes_notify after insert on public.post_likes
  for each row execute function public.on_post_like_notify();

create or replace function public.on_post_repost_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_user(
    (select author_id from public.posts where id = new.post_id),
    new.user_id, 'repost', new.post_id);
  return new;
end;
$$;
drop trigger if exists post_reposts_notify on public.post_reposts;
create trigger post_reposts_notify after insert on public.post_reposts
  for each row execute function public.on_post_repost_notify();

create or replace function public.on_post_reply_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.parent_id is not null then
    perform public.notify_user(
      (select author_id from public.posts where id = new.parent_id),
      new.author_id, 'reply', new.parent_id);
  end if;
  return new;
end;
$$;
drop trigger if exists posts_reply_notify on public.posts;
create trigger posts_reply_notify after insert on public.posts
  for each row execute function public.on_post_reply_notify();

create or replace function public.on_follow_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_user(new.following_id, new.follower_id, 'follow', null);
  return new;
end;
$$;
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows
  for each row execute function public.on_follow_notify();
