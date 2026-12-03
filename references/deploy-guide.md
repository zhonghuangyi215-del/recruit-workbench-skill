# 部署指南（公网路线：Supabase + Netlify/Vercel）

面向"什么都不懂"的使用者，每一步给出可照抄的操作。前置条件：能上网的电脑 + 邮箱。全程**不依赖任何公司内部系统**，私人可随时随地部署。

## 1. 建云端数据库（约 5 分钟）

数据库好比"放在别人机房的 Excel"，Supabase 提供免费档（500MB 存储，足够几千条候选人记录）。

1. 浏览器打开 https://supabase.com → Get Started → 用邮箱注册登录
2. 点 **New project**：
   - Name：`recruit-workbench`（随意）
   - Database Password：设一个并**记下来**（后面不小心进后台会用到）
   - Region：选离你近的（如 Tokyo / Singapore）
3. 等约 1 分钟，项目建好后进入控制台
4. 左侧栏找 **SQL Editor** → New query → 打开本仓库 `app/schema.sql`，全选复制粘贴进去 → 点 **Run**
5. 显示 Success 即建库完成。此时库里有了 4 张表：岗位、候选人、笔记、设置

## 1.5 补充授权（新版 Supabase 项目必做，约 1 分钟）

> 2025 年后新创建的 Supabase 项目**不再自动授予表权限**。只跑 schema.sql 会出现"表建好了但读写报错"：
> `permission denied for table recruit_settings`（可在"数据"页或浏览器控制台看到）。

同样在 **SQL Editor** 里再执行一段：

```sql
-- 给匿名客户端密钥（anon / publishable key）授予读写权限
grant usage on schema public to anon, authenticated;
grant all privileges on all tables in schema public to anon, authenticated;
grant all privileges on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
```

再次打开应用不再报权限错误，即完成。

## 2. 拿钥匙（2 个值）

左侧 **Project Settings（齿轮）→ API**：

- `Project URL`：形如 `https://abcdefgh.supabase.co` —— 复制
- 客户端密钥：新版项目叫 `publishable`（`sb_publishable_...` 开头），旧版项目叫 `anon public`（`eyJ...` 开头）——两种都行，复制任意一个

> 这两个值写进前端代码不算泄密（该密钥本来就是给浏览器用的公开钥匙），真正的权限控制靠第 4 步的安全配置。

## 3. 本地跑起来（5 分钟）

需要 Node.js ≥ 18（https://nodejs.org 下载 LTS 版，一路下一步）。

```bash
cd app
cp .env.example .env
# 用记事本打开 .env，把第 2 步两个值分别贴在等号后面，保存
npm install
npm run dev
```

浏览器打开 http://localhost:8080 —— 这就是你的工作台。先到「岗位」页新建一个岗位，再录候选人。

## 4. 安全收紧（公网部署前必读）

`schema.sql` 默认策略是"持有钥匙的人都能读写"（单人使用场景的默认值）。要放到公网，三选一：

**方案 1（推荐）：开登录**

1. Supabase 控制台 → Authentication → Providers → 启用 Email
2. Users → Add user，建一个你自己的账号
3. SQL Editor 执行（把 4 条放行策略替换为只认登录用户）：

```sql
drop policy if exists recruit_positions_access  on public.recruit_positions;
drop policy if exists recruit_candidates_access on public.recruit_candidates;
drop policy if exists recruit_notes_access      on public.recruit_notes;
drop policy if exists recruit_settings_access   on public.recruit_settings;

create policy recruit_positions_access  on public.recruit_positions  for all to authenticated using (true) with check (true);
create policy recruit_candidates_access on public.recruit_candidates for all to authenticated using (true) with check (true);
create policy recruit_notes_access      on public.recruit_notes     for all to authenticated using (true) with check (true);
create policy recruit_settings_access   on public.recruit_settings  for all to authenticated using (true) with check (true);
```

> 效果：未登录的访客打不开任何数据。前端需要补一个登录页（Supabase Auth 的 `signInWithPassword`），工作量约半天。

**方案 2**：只部署在公司内网，靠公司网关（SSO/VPN）拦截 —— 什么都不用改。

**方案 3**：Netlify/Vercel 付费档自带的访问保护，或前面套一层 Cloudflare Access。

## 5. 部署上线（免费，两种任选）

### 方案 A：Netlify Drop 拖拽上传（最简单，无需 Git）

1. 本地构建：`cd app && npm run build`，得到 `app/dist/` 目录（纯静态文件）
2. 把 `dist` 目录里的内容压缩成 zip（或直接准备 dist 文件夹）
3. 浏览器打开 https://app.netlify.com/drop → 登录（GitHub 或邮箱均可）→ 把 zip 或 dist 文件夹拖进页面
4. 几十秒后拿到 `https://随机名字.netlify.app` —— 这就是公网网址，任何电脑/浏览器打开都能用
5. 想改网址前缀：站点设置 → **Change site name**

### 方案 B：Vercel / Netlify Git 集成（代码推 GitHub 后自动部署）

1. https://vercel.com 用 GitHub 账号登录（代码先推到 GitHub）
2. Add New → Project → Import 你的仓库
3. 配置：
   - Framework Preset：**Vite**（会自动识别）
   - **Root Directory：`app`**（重要！代码在子目录里）
   - Environment Variables：添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` 两个值
4. Deploy → 1 分钟后拿到 `https://你的项目.vercel.app`

**Netlify（Git 方式）**：build command `npm run build`，publish directory `app/dist`，环境变量同上。

### 更新已上线的版本

- Netlify Drop 站点：重新 `npm run build` 打 zip → 站点 **Deploys** 页把新包拖进去（网址不变）
- Vercel/Netlify Git 方式：推送代码自动重新部署

## 6. 日常数据安全

- 「数据」页每周导出一次 JSON 留底（一键全量备份）
- 导出的 JSON/CSV 含手机号邮箱，**外发前先删敏感列**
- Supabase 免费档 7 天不访问会暂停项目，重新登录控制台点 Restore 即可（数据不丢）
