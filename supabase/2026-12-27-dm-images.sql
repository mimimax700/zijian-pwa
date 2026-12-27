-- v232 私信/群聊发图片:image_url 列,纯图片消息 content 可为空
alter table public.direct_messages add column if not exists image_url text;
alter table public.group_messages add column if not exists image_url text;
alter table public.direct_messages alter column content set default '';
alter table public.group_messages alter column content set default '';
alter table public.direct_messages drop constraint if exists direct_messages_content_check;
alter table public.direct_messages add constraint direct_messages_content_check
  check (char_length(content) <= 2000 and (char_length(btrim(content)) >= 1 or image_url is not null));
alter table public.group_messages drop constraint if exists group_messages_content_check;
alter table public.group_messages add constraint group_messages_content_check
  check (char_length(content) <= 2000 and (char_length(btrim(content)) >= 1 or image_url is not null));
notify pgrst, 'reload schema';
