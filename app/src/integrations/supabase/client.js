
// Supabase 客户端：连接信息从环境变量读取（复制 .env.example 为 .env 后填写）
// Vite 约定：只有 VITE_ 前缀的变量会暴露给前端代码。
// 注意：anon key 是公开的客户端密钥，真正的访问控制靠数据库的 RLS 策略（见 schema.sql）。

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    '缺少 Supabase 配置：请复制 .env.example 为 .env，填入 VITE_SUPABASE_URL 与 VITE_SUPABASE_ANON_KEY'
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
