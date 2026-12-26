create table if not exists public.parallel_saves_history(
 id bigint generated always as identity primary key,
 user_id uuid not null, state jsonb not null, device text,
 updated_at timestamptz, backed_at timestamptz not null default now());
alter table public.parallel_saves_history enable row level security;
insert into public.parallel_saves_history(user_id,state,device,updated_at)
 select user_id,state,device,updated_at from public.parallel_saves;
create or replace function public.parallel_save_rich(s jsonb) returns numeric language sql immutable as $$
 select coalesce(jsonb_array_length(coalesce(s->'posts','[]'::jsonb)),0)*10
 + coalesce(jsonb_array_length(coalesce(s->'friends','[]'::jsonb)),0)*5
 + coalesce(jsonb_array_length(coalesce(s->'groupMsgs','[]'::jsonb)),0)*2
 + coalesce((s->>'day')::numeric,1)*3
 + coalesce((s->>'fans')::numeric,0)/10 $$;
create or replace function public.parallel_saves_guard() returns trigger language plpgsql as $$
begin
 if coalesce(new.state->>'__allowReset','') <> 'true'
    and jsonb_array_length(coalesce(old.state->'posts','[]'::jsonb)) >= 10
    and public.parallel_save_rich(new.state) < public.parallel_save_rich(old.state) - 50 then
   raise exception 'parallel save overwrite blocked: new save much poorer than cloud';
 end if;
 if not exists(select 1 from public.parallel_saves_history h where h.user_id=old.user_id and h.backed_at > now()-interval '1 hour') then
   insert into public.parallel_saves_history(user_id,state,device,updated_at) values(old.user_id,old.state,old.device,old.updated_at);
 end if;
 return new;
end $$;
drop trigger if exists parallel_saves_guard_trg on public.parallel_saves;
create trigger parallel_saves_guard_trg before update on public.parallel_saves
 for each row execute function public.parallel_saves_guard();
select count(*) as history_rows from public.parallel_saves_history;
-- v208 fix: 服务端回补以 service_role 写存档,触发器写历史表需授权,否则 PATCH 403 整轮丢失
grant select, insert, update on public.parallel_saves_history to service_role;
alter function public.parallel_saves_guard() security definer set search_path = public;
