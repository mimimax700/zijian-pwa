-- v181 平行字间离线自动热闹
-- 服务端每小时（北京时间 1-6 点静默）调用 Edge Function zijian-parallel 的 cron_tick，
-- 生成居民动态/留言互回复/大群群聊并写入 parallel_saves 云存档。
-- 前置：Edge secret TOWN_CRON_SECRET 已设置；cron 请求头 x-town-cron 须与之相同（值不入仓）。
create extension if not exists pg_cron;
create extension if not exists pg_net;
grant select, update on public.parallel_saves to service_role;
-- 定时任务 zijian-town-live：'7 * * * *' -> net.http_post(.../functions/v1/zijian-parallel,
--   headers apikey/Authorization publishable + x-town-cron, body {"mode":"cron_tick"})
-- 限频：每存档每小时最多一轮（townLiveAt 55 分钟内跳过），30 天未更新跳过，冲突（updated_at 变化）放弃写入。
