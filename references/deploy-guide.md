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

## 1.5 数据库权限核对（遇到 permission denied 时处理）

建表成功不代表客户端角色已经获得表权限。若应用报 `permission denied`，先确认 Project URL/key 指向正确项目，再检查报错涉及的数据库角色、schema/table/sequence 的 GRANT，以及对应表的 RLS policy。GRANT 与 RLS 是两层控制，必须分别核实。

**重要：当前 `app/schema.sql` 的示例策略使用 `to public` 且无条件允许读写。** 配合前端公开的 anon/publishable 客户端密钥，只要 anon 角色同时拥有相应的表操作 GRANT，任何能访问 Supabase API 的人都可能读写这些表。它只适合明确接受该风险的个人测试/演示环境，不适合存放真实候选人资料的公网生产环境。

旧版参考部署曾使用以下宽泛授权来排除对象权限问题：

```sql
grant usage on schema public to anon, authenticated;
grant all privileges on all tables in schema public to anon, authenticated;
grant all privileges on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
```

这段 SQL **不是安全加固步骤**，也不是所有 Supabase 项目都必须执行的固定步骤。仅在理解其影响、确认当前角色和测试环境后才考虑使用；不要在生产环境无审查地授予 anon 广泛权限或设置宽泛的 default privileges。生产环境应按应用实际操作授予最小对象权限，并让 RLS/API 授权真正限制数据访问。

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

## 4. 安全配置（公网或真实候选人数据部署前必读）

当前参考应用是浏览器端 React/Vite 应用，使用公开的 Supabase 客户端密钥；仓库现有前端没有完整的应用登录流程。**不要把当前默认配置直接用于公网生产环境或真实候选人数据。** anon/publishable key 本来就会出现在浏览器中，不能作为秘密或用户身份凭证。

安全要分别检查两层：

- **应用入口**：谁可以打开静态网页。
- **数据接口**：谁可以直接调用 Supabase REST/API 读取或修改数据库。

只保护网页入口的登录网关、Netlify/Vercel 访问保护或 Cloudflare Access，不会自动保护另一个域名上的 Supabase API。除非网关也能可靠保护数据 API、验证用户身份并把可信身份传递到后端/数据库，否则不能把“网页需要登录”当成数据安全已经完成。

### 方案选择

**方案 1：单人账号访问（需要补应用登录与数据库策略）**

1. 启用 Supabase Auth，并在前端实现登录、会话恢复和退出登录。
2. 按实际账号模型设计 RLS，并删除当前面向 public 的无条件放行策略。
3. 如果只允许一个固定账号，策略应明确限制到该账号的 `auth.uid()`；仅使用 `TO authenticated USING (true)` 代表所有已登录用户都能访问全部匹配行，并不构成用户间隔离。
4. 禁用不需要的公开注册，并分别测试未登录、允许账号和其他账号的读写权限。

**方案 2：公司多用户/部门隔离**

当前数据模型没有完整的用户/租户归属字段，也没有现成的角色权限体系。需要先定义角色—资源授权矩阵，再评估增加归属字段、服务端授权、RLS policy 和审计能力。不能只把 policy 改成 `to authenticated` 就宣称实现了部门隔离。

**方案 3：公司网关或内网部署**

可以作为额外的入口保护层，但必须确认 Supabase/API 数据接口也不能被绕过访问。若 Supabase 项目仍暴露公网 API，单独保护静态网页域名并不足够。应验证 API 的网络可达性、身份校验和数据库策略；必要时通过受控后端代理访问数据库，而不是让浏览器直连。

### 上线前检查

- 未登录用户直接请求数据 API 时，不能读取或修改不应访问的数据。
- 不同账号/角色只能访问授权范围内的数据；若系统不支持该能力，应明确限制为单人使用而非多人上线。
- 检查所有表、操作类型、数据库角色的 GRANT 与 RLS；不能只检查页面按钮。
- 浏览器代码和构建产物中不得包含数据库密码、service_role key 或其他服务端密钥。
- 使用脱敏测试数据验证权限拒绝、登录失效、会话过期和错误处理。

不要沿用“加一个网关即可什么都不用改”或“把策略改为 authenticated 就完成企业权限”的简化结论。真实部署需要按目标环境验证。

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
