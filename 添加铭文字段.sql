-- 在 Supabase Dashboard → SQL Editor 里执行（Project: etxxigwpnhjjbebybdoz）
-- 给 manholes 表增加「铭文 / 铸造厂」字段。重复执行不会报错。

ALTER TABLE public.manholes
ADD COLUMN IF NOT EXISTS inscription text;

-- 允许匿名/已认证用户随记录写入与读取该字段（沿用现有 RLS，仅补列本身即可；
-- 若你的表用的是 GRANT 方式，下面这句确保 publishable key 能读写该列）
GRANT SELECT, INSERT, UPDATE ON public.manholes TO anon, authenticated;
