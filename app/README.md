# 招聘跟进工作台（Recruit Workbench）

单人使用的招聘跟进工具：岗位画像 → 候选人逐轮推进 → 自动结论 → 漏斗分析 → 富文本笔记，数据存云端数据库，多端一致。

**技术栈**：React 18 + Vite 5 + Tailwind CSS + shadcn/ui + Supabase（Postgres）

## 功能一览

| 页签 | 功能 |
|---|---|
| 总览 | 6 张 KPI 卡（可点击跳转）、近期面试与待办、待安排超期风险提示 |
| 岗位 | 岗位 CRUD、优先级/状态、每岗位独立面试流程配置、部门/城市字典联动 |
| 候选人 | 表格 / 看板 / 日程三视图、筛选搜索、右侧编辑面板逐轮推进、环节回滚、淘汰原因（8 类预设）、录用/未录用决策 |
| 分析 | 每岗位漏斗转化卡、部门筛选、列配置 |
| 数据 | 部门/城市字典、导出 JSON/CSV、导入 JSON、数据自检、清空 |
| 笔记 | 目录树组织、富文本（加粗/字号/标题/列表/表格等）、标签、置顶、搜索 |

**范围说明**：本仓库不含日历同步、定时任务与独立日程页签；面试日期由使用者在候选人环节上手工填写，通过候选人页的「日程视图」查看。

**内置隐性排序**（无排序控件，固定规则）：岗位按 状态(在招→暂停→关闭) → 优先级(P0→P1→P2)；候选人按 待安排 → 进行中 → 其余 → 已淘汰；分析页遵循岗位排序。

## 快速开始

### 前置条件

- Node.js ≥ 18
- 一个免费的 [Supabase](https://supabase.com) 账号

### 四步跑起来

**1. 建库（含补充授权）**

登录 Supabase → New Project（名字随意，区域就近）→ 左侧 SQL Editor → 把本仓库 `schema.sql` 整段粘贴进去 → Run。

**新版 Supabase 项目（2025 后创建）必做**：再执行一段授权 SQL，否则读写报 `permission denied`（表建好了不等于能访问）：

```sql
grant usage on schema public to anon, authenticated;
grant all privileges on all tables in schema public to anon, authenticated;
grant all privileges on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
```

**2. 拿到连接信息**

Project Settings → API，复制 `Project URL` 和客户端密钥（新版叫 `publishable`，`sb_publishable_...` 开头；旧版叫 `anon public`，`eyJ...` 开头；两种都行）。

**3. 配置环境变量**

```bash
cp .env.example .env
# 编辑 .env，填入上面两个值
```

**4. 启动**

```bash
npm install
npm run dev        # 打开 http://localhost:8080
```

先到「岗位」页新建一个岗位，再录候选人，即可开始使用。

## 部署上线（免费）

| 平台 | 步骤 |
|---|---|
| **Netlify Drop（最简单）** | `npm run build` → 把 `dist` 打成 zip → 拖进 https://app.netlify.com/drop → 即刻得到公网网址 |
| Vercel | 导入 Git 仓库 → Framework 选 Vite → 环境变量填 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` → Deploy |
| Netlify（Git 方式） | build 命令 `npm run build`，发布目录 `dist`，环境变量同上 |

**更新已上线版本**：Netlify Drop 站点在 Deploys 页拖入新 zip 即可（网址不变）；Git 集成方式推送代码自动更新。

## 已知行为说明

- **流程快照隔离**：创建候选人时会把他所应聘岗位的面试流程（环节 + 面试官）拷贝为快照存入候选人记录。之后岗位改流程，只影响新候选人；老候选人面板仍显示创建时的流程。候选人面板的「调整流程（仅该候选人）」可单独改一人。
- **「自定义流程」标记**：仅当该候选人的流程与岗位**当前**配置不一致时才显示（表示快照已冻结或单独调整过）。

## 安全（公网或真实候选人数据部署前必读）

当前参考应用是浏览器端 React/Vite 应用，使用公开的 Supabase 客户端密钥；仓库现有前端没有完整的应用登录流程。`schema.sql` 中的 `to public` 无条件放行策略会允许请求通过 RLS；如果 anon 角色同时拥有相应的表操作 GRANT，任何能访问 Supabase API 的人都可能读写数据。该配置只适合明确接受风险的个人测试/演示环境，不适合公网生产环境或真实候选人资料。

安全要分别保护网页入口和数据库/API。只给静态网页加公司网关、Cloudflare Access 或托管平台访问保护，不会自动保护 Supabase API 的直连地址。

正式使用前必须：
1. 实现并验证应用身份认证（例如 Supabase Auth 或公司认可的身份方案）。
2. 删除无条件放行的 public policy，按实际账号/角色设计 RLS。
3. 明确区分单人账号与多人/部门隔离：`TO authenticated USING (true)` 只表示所有已登录用户都可访问匹配数据，不会自动隔离不同用户。
4. 检查每张表、每种操作的 GRANT 与 RLS，并用未登录及不同权限账号直接请求 API 验证。
5. 不在前端暴露数据库密码、service_role key 或其他服务端密钥。

当前数据模型尚未提供完整的用户/租户归属和角色权限体系。若要支持多招聘人员或部门间数据隔离，需要先设计并实现相应的数据归属字段、服务端授权与数据库策略，不能仅修改 policy 目标角色。详见 [公司系统适配指南](../references/adaptation.md) 与 [部署指南](../references/deploy-guide.md)。

候选人数据含手机号、邮箱、简历和面试评价；导出的 JSON/CSV、日志和页面截图外发前应按公司要求脱敏。

## 目录结构

```
src/
├── pages/Index.jsx                  # 页壳：顶栏 + 6 页签
├── components/recruit/tabs/         # 总览/岗位/候选人/分析/数据/笔记
├── components/recruit/              # 候选人面板、岗位弹窗等
├── contexts/RecruitContext.jsx      # 全局状态：加载/保存/环节状态机
├── services/recruitDb.js            # 数据库读写（Supabase 客户端）
├── integrations/supabase/client.js  # Supabase 连接（读 .env）
└── lib/recruit/                     # 结论判定、排序、统计、校验
```

## 二次开发提示（适配自己公司）

- **换部门/环节术语**：`src/lib/recruit/constants.js`（环节类型、状态、原因分类全在这）
- **改排序规则**：`src/lib/recruit/sort.js`（三处隐性排序的唯一定义点）
- **结论判定口径**：`statusKeyOf`（`lib/recruit/derive.js`），全站所有徽标/统计共用，改一处生效
- **接公司内部登录**：包一层网关或改用 Supabase Auth，见上文「安全」

## 许可

仅供学习与内部使用。
