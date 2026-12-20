alter table public.direct_messages add column if not exists recalled boolean not null default false;
drop policy if exists dm_recall on public.direct_messages;
create policy dm_recall on public.direct_messages for update to authenticated
  using (sender_id = auth.uid() and created_at > now() - interval '5 minutes')
  with check (sender_id = auth.uid());
notify pgrst, 'reload schema';
