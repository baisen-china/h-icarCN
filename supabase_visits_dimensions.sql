-- ============================================================================
-- 网站访问统计 · 多维度字段扩展（幂等，可重复执行）
-- ----------------------------------------------------------------------------
-- 新增三个维度字段：
--   channel      来源渠道：direct 直接访问 / search 搜索引擎 / social 社交分享
--                          / wechat 微信内置浏览器 / internal 站内跳转 / other 其他外链
--   ref_host     来源域名；站内跳转时记录来源模块名
--   device_type  设备类型：mobile / tablet / desktop
--
-- 说明：
--   1. 字段可为空，历史数据不受影响（旧记录这些字段为空）。
--   2. 前端埋点已做容错：字段不存在时自动退回基础字段上报，数据不丢；
--      加完字段后 1 小时内自动恢复完整维度，无需改代码。
--   3. 统计接口同样做了容错：查询新字段失败时自动退回基础字段，统计页不会挂。
-- ============================================================================

-- 1) 增加字段
alter table public.page_visits add column if not exists channel     text default '';
alter table public.page_visits add column if not exists ref_host    text default '';
alter table public.page_visits add column if not exists device_type text default '';

-- 2) 维度查询索引
create index if not exists idx_page_visits_channel on public.page_visits(channel);
create index if not exists idx_page_visits_device_type on public.page_visits(device_type);

-- 3) 触发 PostgREST 立即刷新 schema 缓存（否则可能要等 30~60 秒才生效）
do $$ begin perform pg_notify('pgrst', 'reload schema'); exception when others then null; end $$;

-- 4) 验证：应能看到三个新字段
-- select column_name, data_type from information_schema.columns
--  where table_name = 'page_visits' order by ordinal_position;
