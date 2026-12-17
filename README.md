# recruit-workbench-skill

一个可安装到 AI 模型（Deepseek / Claude Code 等）的 **Skill**：让模型按使用者的偏好，从零搭建出一个「招聘跟进工作台」——岗位画像、候选人逐轮面试推进、看板/表格/日程视图、漏斗分析、富文本笔记、云端数据。

**默认路线零公司内部依赖**：数据库用公开版 Supabase，前端可托管到 Netlify / Vercel 等静态平台，适合个人试用和单人场景。当前数据库默认策略是开放的测试配置；录入真实候选人资料或用于公网生产前，必须先完成身份认证与数据访问控制（见「安全提醒」）。公司内网适配是**可选附录**。

## 界面预览

| 总览（KPI · 待办 · 风险提醒） | 新建岗位（画像 + 面试流程配置） |
|---|---|
| ![总览](docs/screenshots/01-overview.png) | ![新建岗位](docs/screenshots/02-new-position.png) |

新建候选人（简历链接、备注、入库后逐轮推进）：

![新建候选人](docs/screenshots/03-new-candidate.png)

## 仓库结构

```
recruit-workbench-skill/
├── SKILL.md                 # Skill 本体：模型读到它就知道怎么引导你
├── app/                     # 完整可运行的参考实现（React + Vite + Supabase）
│   ├── schema.sql           # 一键建表脚本（4 张表）
│   ├── .env.example         # 环境变量模板
│   └── README.md            # 实现的使用说明（快速开始/部署/安全）
├── references/              # Skill 附带的知识文档（模型按需读取）
│   ├── prd.md               # 产品需求文档（FR 编号 + 验收标准 + QA 清单）
│   ├── deploy-guide.md      # 参考部署手册（数据库权限核对与安全配置）
│   ├── adaptation.md        # 【可选】换公司/换数据库/接内部系统的适配指南
│   └── pitfalls.md          # 12 条真实踩坑复盘（排障先查这里）
├── evals/                   # Skill 评测用例
└── docs/screenshots/        # README 展示用界面截图
```

## 怎么用

**方式一：安装为 Skill（推荐）**

把本仓库克隆到模型端的 skills 目录（CatPaw 为 `~/.catpaw/skills/`）：

```bash
git clone <本仓库地址> ~/.catpaw/skills/recruit-workbench
```

之后对模型说「帮我搭一个招聘跟进工作台」，Skill 会自动触发，模型会先询问你的偏好（页签取舍、面试环节叫法、部署方式），再带你部署。

**方式二：直接用参考实现**

跳过 Skill，直接照 [app/README.md](app/README.md) 的步骤运行：建 Supabase 库 → 填 `.env` → `npm run dev`。若遇到数据库权限报错，按部署指南核对 GRANT 与 RLS；公网生产部署前必须先完成安全配置。

## 部署上线（免费，二选一）

以下仅说明静态前端的托管方式。拿到公网网址不代表数据库/API 已受到保护；部署前必须先完成「安全提醒」中的数据访问控制。

| 方式 | 适合 |
|---|---|
| **Netlify Drop 拖拽**：`npm run build` 后把 dist 打成 zip 拖进 https://app.netlify.com/drop | 不懂 Git 的用户，2 分钟拿到公网网址 |
| **Vercel / Netlify Git 集成**：代码推 GitHub 后导入仓库自动部署 | 想长期迭代、自动更新 |

## 已知修复

- **候选人流程快照**：创建候选人时写入岗位流程快照，改岗位流程不再影响老候选人（快照隔离）。此前版本缺失该逻辑，详见 `references/pitfalls.md` #12。
- **数据库权限排查**：建表成功不代表客户端角色拥有所需权限。遇到 `permission denied` 时，按 `references/deploy-guide.md` §1.5 分别核对 GRANT 与 RLS，不要无条件复制宽泛授权。

## 范围说明

本仓库**不含**：日历同步、定时任务、独立日程页签、多角色权限。面试日期由使用者手工填写在候选人环节上，通过候选人页的「日程视图」查看。需要内部日历对接时见 `references/adaptation.md`（可选章节）。

## 安全提醒

`app/schema.sql` 的默认 RLS 策略是对 `public` 无条件放行，仅适合明确接受风险的个人测试/演示环境。**不要直接用于公网生产或真实候选人数据**；网页入口加登录不等于 Supabase API 已受保护。正式部署前应实现身份认证、按实际身份设计 RLS，并验证 API 直连权限，详见 `references/deploy-guide.md` §4。候选人数据含个人信息，导出与外发前请脱敏。
