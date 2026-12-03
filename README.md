# recruit-workbench-skill

一个可安装到 AI 模型（CatPaw / Claude Code 等支持 Skills 的客户端）的 **Skill**：让模型按使用者的偏好，从零搭建出一个「招聘跟进工作台」——岗位画像、候选人逐轮面试推进、看板/表格/日程视图、漏斗分析、富文本笔记、云端数据。

## 仓库结构

```
recruit-workbench-skill/
├── SKILL.md                 # Skill 本体：模型读到它就知道怎么引导你
├── app/                     # 完整可运行的参考实现（React + Vite + Supabase）
│   ├── schema.sql           # 一键建表脚本（4 张表）
│   ├── .env.example         # 环境变量模板
│   └── README.md            # 实现的使用说明（快速开始/部署/安全）
└── references/              # Skill 附带的知识文档（模型按需读取）
    ├── prd.md               # 产品需求文档（FR 编号 + 验收标准 + QA 清单）
    ├── deploy-guide.md      # 小白也能照抄的部署手册
    ├── adaptation.md        # 换公司/换数据库/接内部系统的适配指南
    └── pitfalls.md          # 10 条真实踩坑复盘（排障先查这里）
```

## 怎么用

**方式一：安装为 Skill（推荐）**

把本仓库克隆到模型端的 skills 目录（CatPaw 为 `~/.catpaw/skills/`）：

```bash
git clone <本仓库地址> ~/.catpaw/skills/recruit-workbench
```

之后对模型说「帮我搭一个招聘跟进工作台」，Skill 会自动触发，模型会先询问你的偏好（页签取舍、面试环节叫法、部署方式），再带你部署。

**方式二：直接用参考实现**

跳过 Skill，直接照 [app/README.md](app/README.md) 的四步说明部署：建 Supabase 库 → 填 `.env` → `npm run dev` → Vercel 上线。

## 范围说明

本仓库**不含**：日历同步、定时任务、独立日程页签、多角色权限。面试日期由使用者手工填写在候选人环节上，通过候选人页的「日程视图」查看。需要内部日历对接时见 `references/adaptation.md` §3。

## 安全提醒

`app/schema.sql` 的默认数据策略是放行的（适配内网/网关场景）。**公网部署前必读** `references/deploy-guide.md` §4，收紧为登录后访问。
