# 踩坑清单（真实事故复盘）

这套系统从 0 到 1 过程中真实踩过的坑。出现对应症状时先查这里，能省掉整段排查时间。

## 1. 新环境创建记录报 `null value in column "note_type" violates not-null constraint`

**症状**：页面功能都正常，一点"新建笔记"（或类似的新建）就弹保存失败，数据库报 NOT NULL 约束。
**根因**：建表时给了 `not null` 却没给 `default`；前端创建新对象时该字段还是 `null`，直捅数据库被拒。
**修复**：DB 层 `alter table ... alter column ... drop not null`（或补 default）；同时前端写入处兜底 `note_type: value || ""`。
**预防**：建表脚本里每个 NOT NULL 都带 default（本仓库 `schema.sql` 已如此），前端写库字段一律兜底。

## 2. 改了功能但页面"看不见新页签"

**症状**：明明代码里加了页签，用户说"右侧渲染看不到"。
**根因**：页签条是单行 flex 布局，第 7 个页签在窄窗口下被裁掉了。不是功能没做，是被布局吃掉了。
**修复**：页签容器加 `flex-wrap`。
**预防**：横向排列的 UI 元素，默认都加 `flex-wrap`。

## 3. 改了候选人状态，总览/看板/分析对不上

**症状**：淘汰一个人，列表徽标变了，但总览 KPI 或漏斗数字没变。
**根因**：结论判定逻辑在多处被各写了一份，改一处漏一处。
**修复**：全部收敛到单一函数 `statusKeyOf`（`app/src/lib/recruit/derive.js`），总览 KPI、候选人徽标、看板过滤、分析漏斗、筛选器全部调它。
**预防**：任何"由 A 推导出 B"的逻辑只写一份；新页面接入时只准 import，不准重写。

## 4. 排序规则岗位页和分析页不一致

**根因**：同一条"在招→暂停→关闭，再按 P0→P1→P2"在两个页面各写了一份。
**修复**：抽成共享模块 `app/src/lib/recruit/sort.js`，两处 import 同一个比较函数。
**预防**：同类坑：分页、筛选重置页码这类"全局约定"也应收敛到一处。

## 5. 生成代码后项目卡死在"正在生成"

**症状**：AI 生成平台发出需求后长时间 busy，或生成到一半的文件带 `<<<<<<< Updated upstream` 冲突标记，页面白屏。
**根因**：长耗时任务被中途 kill/打断，留下半成品文件。
**修复**：全量扫源码查 `<<<<<<<`/`=======`/`>>>>>>>` 冲突标记；检查 vite 构建日志哪一模块报 500。
**预防**：一次只发一个完整模块的改动；中断后先做全量完整性扫描再继续。

## 6. 白屏但"什么都没坏"

**症状**：页面纯白，控制台无错。
**排查顺序**：① 所有源码模块逐个 GET，看哪个 500（=语法/导入错误）；② 查冲突标记（见上条）；③ 查启动包 Provider 链（某 Provider 等一个永远不会来的条件就渲染空）。本实现里最容易犯的是：入口处包了等待 `window.xxx` SDK 的 Provider，在没那个 SDK 的环境下永远等待 → 渲染空字符串。
**预防**：不要让页面启动依赖"环境里存在某个全局对象"。

## 7. 导入 JSON 后候选人全没了 / 引用断链

**根因**：导入是"先清空再逐条插入"，岗位会拿到**新的数据库 id**；如果直接沿用导出文件里的旧 positionId，候选人就挂到不存在的岗位上。
**修复**：导入时建"旧 id → 新 id"映射表，插入候选人前重写 positionId（`app/src/services/recruitDb.js` 的 `replaceAll` 已实现）。
**预防**：任何"删了重建"的批量操作都要重写外键引用。

## 8. 笔记目录树移不动 / 移完消失

**根因**：把笔记移到它自己的子孙下面，会形成环，从根节点遍历永远到不了。
**修复**：移动前先算目标笔记的全部后代集合，目标在其中就拒绝移动（NotesTab 的 `descendantIds` 防护）。
**预防**：一切"父子自引用"结构（目录、组织树）都要做防环校验。

## 9. 数据库时间/日期错位一天

**根因**：`timestamptz` 存的是绝对时刻，前端 `new Date(value)` 按浏览器时区显示——这没问题；但**业务日期字段**（面试日期）存字符串 `YYYY-MM-DD`（`date` 或 text），不要存 timestamp，否则跨时区会漂移。
**预防**：日历型业务日期用 `YYYY-MM-DD` 字符串；审计时间才用 `timestamptz`。本实现 `schema.sql` 已按此约定。

## 10. 前端构建产物巨大（>600KB）但用户没感觉慢

不是 bug，是单页应用无代码分割的常态。懒加载优化（`React.lazy` + manualChunks）等用户真的抱怨慢了再做，不要提前优化。

## 11. 表建好了但一切读写报 `permission denied for table ...`（新版 Supabase 必踩）

**症状**：schema.sql 全部执行成功，页面能打开，但顶部红条报"云端数据读取失败：读取设置失败: permission denied for table recruit_settings"。
**根因**：2025 年后新建的 Supabase 项目**默认不再自动授予表权限**（不再有 default privileges），建表脚本只建了表+RLS 策略，没发 GRANT，匿名角色没有表级权限。注意这与 RLS 无关——RLS 拒绝读会返回空集，GRANT 缺失才会报 permission denied。
**修复**：SQL Editor 执行（deploy-guide §1.5 同款）：

```sql
grant usage on schema public to anon, authenticated;
grant all privileges on all tables in schema public to anon, authenticated;
grant all privileges on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
```

**预防**：凡是"新建 Supabase 项目 + 跑建表脚本"的流程，验收第一步就应确认能读能写，而不是只看建表成功。

## 12. 改了岗位的面试流程，所有在跟候选人的流程跟着变（快照缺失）

**症状**：编辑岗位把「业务初试」面试官从李四改成王五，发现老候选人面板里也显示王五；PRD 要求的"改岗位流程不影响老候选人（快照隔离）"失效。
**根因**：候选人记录里的 `stages`（流程快照）从未写入——创建候选人时只提交了基本资料，`candidate.stages` 恒为空，读取时全部回落到岗位的**实时**流程。旧版线上系统是在创建时写入快照的，参考实现移植时漏掉了。
**修复**（本仓库已修复）：
1. `app/src/contexts/RecruitContext.jsx` 的 `saveCandidate`：创建分支里深拷贝岗位当前流程写入 `stages`（`flowOf(pos).map((s) => ({ ...s }))`），编辑分支不动；
2. `app/src/lib/recruit/derive.js` 新增 `isFlowCustomized(candidate, position)`：仅当候选人快照与岗位**当前**流程不同才判定为"自定义流程"（否则每个新候选人都会误挂「自定义流程」标记），`CandidatePanel.jsx` 与 `CandidatesTab.jsx` 均改用它。
**预防**：凡是"配置在后、实例在前"的结构（岗位流程→候选人、商品价格→订单），实例创建时必须落快照；验收时用"改配置→看老实例"验证，而不是只看新实例。
