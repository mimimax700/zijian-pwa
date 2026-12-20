create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists dm_pair_idx on public.direct_messages(sender_id, recipient_id, created_at);
create index if not exists dm_recipient_idx on public.direct_messages(recipient_id, created_at desc);
alter table public.direct_messages enable row level security;
drop policy if exists dm_select on public.direct_messages;
create policy dm_select on public.direct_messages for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists dm_insert_mutual on public.direct_messages;
create policy dm_insert_mutual on public.direct_messages for insert to authenticated
  with check (sender_id = auth.uid()
    and exists (select 1 from public.follows f1 where f1.follower_id = auth.uid() and f1.following_id = recipient_id)
    and exists (select 1 from public.follows f2 where f2.follower_id = recipient_id and f2.following_id = auth.uid()));
drop policy if exists dm_update_read on public.direct_messages;
create policy dm_update_read on public.direct_messages for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
grant select, insert, update on public.direct_messages to authenticated;
notify pgrst, 'reload schema';
