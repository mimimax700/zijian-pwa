-- 群聊：建群、拉好友、群消息
create table if not exists public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists group_messages_group_time on public.group_messages(group_id, created_at);
create index if not exists group_members_user on public.group_members(user_id);

alter table public.chat_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_messages enable row level security;

create or replace function public.is_group_member(gid uuid)
returns boolean language sql security definer stable as $$
  select exists(select 1 from public.group_members where group_id = gid and user_id = auth.uid());
$$;

drop policy if exists groups_select on public.chat_groups;
create policy groups_select on public.chat_groups for select to authenticated
  using (public.is_group_member(id) or owner_id = auth.uid());
drop policy if exists groups_insert on public.chat_groups;
create policy groups_insert on public.chat_groups for insert to authenticated
  with check (owner_id = auth.uid());
drop policy if exists groups_update on public.chat_groups;
create policy groups_update on public.chat_groups for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists groups_delete on public.chat_groups;
create policy groups_delete on public.chat_groups for delete to authenticated
  using (owner_id = auth.uid());

drop policy if exists members_select on public.group_members;
create policy members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
drop policy if exists members_insert on public.group_members;
create policy members_insert on public.group_members for insert to authenticated
  with check (
    exists(select 1 from public.chat_groups g where g.id = group_id and g.owner_id = auth.uid())
    or (user_id = auth.uid() and public.is_group_member(group_id))
  );
drop policy if exists members_delete on public.group_members;
create policy members_delete on public.group_members for delete to authenticated
  using (user_id = auth.uid() or exists(select 1 from public.chat_groups g where g.id = group_id and g.owner_id = auth.uid()));

drop policy if exists gmsg_select on public.group_messages;
create policy gmsg_select on public.group_messages for select to authenticated
  using (public.is_group_member(group_id) and (expires_at is null or expires_at > now()));
drop policy if exists gmsg_insert on public.group_messages;
create policy gmsg_insert on public.group_messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_group_member(group_id));
drop policy if exists gmsg_recall on public.group_messages;
create policy gmsg_recall on public.group_messages for update to authenticated
  using (sender_id = auth.uid() and created_at > now() - interval '5 minutes')
  with check (sender_id = auth.uid());

grant select, insert, update, delete on public.chat_groups to authenticated;
grant select, insert, delete on public.group_members to authenticated;
grant select, insert, update on public.group_messages to authenticated;
notify pgrst, 'reload schema';
