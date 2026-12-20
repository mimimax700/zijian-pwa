-- 字间：私密动态 / 置顶 / @提及通知 / 主页封面
alter table public.posts add column if not exists visibility text not null default 'public'
  check (visibility in ('public','private'));
alter table public.posts add column if not exists pinned boolean not null default false;
alter table public.profiles add column if not exists cover text;

-- 私密动态只有作者本人可见
drop policy if exists posts_public_read on public.posts;
create policy posts_public_read on public.posts for select
  using (visibility = 'public' or auth.uid() = author_id);

-- 通知类型增加 mention
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like','repost','reply','follow','mention'));

create or replace function public.on_post_mention_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m text;
  target uuid;
begin
  for m in select distinct (regexp_matches(new.content, '@([A-Za-z0-9_一-鿿]{1,32})', 'g'))[1]
  loop
    select id into target from public.profiles where handle = m;
    if target is not null then
      perform public.notify_user(target, new.author_id, 'mention', coalesce(new.parent_id, new.id));
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists posts_mention_notify on public.posts;
create trigger posts_mention_notify after insert on public.posts
  for each row execute function public.on_post_mention_notify();

-- 新列需要补齐列级权限（原表是列级授权）
grant insert (visibility, pinned), update (pinned, visibility) on public.posts to authenticated;
grant update (cover, bio, display_name) on public.profiles to authenticated;
notify pgrst, 'reload schema';
