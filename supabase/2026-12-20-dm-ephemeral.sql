alter table public.direct_messages add column if not exists expires_at timestamptz;
drop policy if exists dm_select on public.direct_messages;
create policy dm_select on public.direct_messages for select to authenticated
  using ((sender_id = auth.uid() or recipient_id = auth.uid())
     and (expires_at is null or expires_at > now()));
notify pgrst, 'reload schema';
