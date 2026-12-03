
// 招聘跟进工作台 · 统计口径（v2：每个岗位按自己的面试流程计算）

import { POS_STATUS_LABEL } from "./constants";
import {
  analyze,
  datePart,
  flowOf,
  progressInfo,
  shiftDate,
  statusKeyOf,
  todoDays,
  todayStr,
} from "./derive";

/** 漏斗/停留表头统一按环节类型聚合（加签聚合为一列） */
export const FUNNEL_TYPES = ["screening", "phone", "biz1", "biz2", "hr", "extra"];

function posFlowMap(positions) {
  return new Map(positions.map((p) => [p.id, flowOf(p)]));
}

/** 候选人维度的流程：自定义流程优先，否则用岗位默认流程 */
function candFlow(c, flows) {
  if (Array.isArray(c.stages) && c.stages.length) return c.stages;
  return flows.get(c.positionId);
}

/** KPI（6 个）；「全流程通过」= 该候选人岗位流程的所有环节通过/跳过 */
export function kpis(positions, candidates) {
  const flows = posFlowMap(positions);
  let pending = 0;
  let doing = 0;
  let failed = 0;
  let pendingDecision = 0;
  let hired = 0;
  for (const c of candidates) {
    const k = statusKeyOf(c, candFlow(c, flows));
    if (k === "hired") hired++;
    else if (k === "pending") pendingDecision++;
    else if (k === "fail") failed++;
    else if (k === "doing") doing++;
    else pending++;
  }
  return {
    openPositions: positions.filter((p) => p.status === "open").length,
    totalPositions: positions.length,
    total: candidates.length,
    pending,
    doing,
    failed, // 含最终未录用
    pendingDecision, // 全流程通过、尚未决策
    hired,
  };
}

/** 岗位下各阶段当前停留人数（待安排+进行中），长度=该岗位流程长度 */
export function stageCounts(positions, candidates) {
  const flows = posFlowMap(positions);
  const map = new Map();
  for (const p of positions) map.set(p.id, (flows.get(p.id) || []).map(() => 0));
  for (const c of candidates) {
    const flow = candFlow(c, flows);
    if (!flow) continue;
    const a = analyze(c, flow);
    if (a.verdict !== "doing") continue;
    const arr = map.get(c.positionId);
    if (!arr) continue;
    // 自定义流程的候选人按当前环节 key 落到岗位默认流程的同名环节
    const posFlow = flows.get(c.positionId) || [];
    const idx = posFlow.findIndex((s) => s.key === a.stage?.key);
    if (idx >= 0 && idx < arr.length) arr[idx] += 1;
  }
  return map;
}

/** 待安排超期（风险提示唯一规则），按天数倒序 */
export function overdueList(positions, candidates, threshold, today = todayStr()) {
  const flows = posFlowMap(positions);
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const rows = [];
  for (const c of candidates) {
    const flow = candFlow(c, flows);
    if (!flow) continue;
    const days = todoDays(c, flow, today);
    if (days !== null && days >= threshold) {
      const a = analyze(c, flow);
      rows.push({ candidate: c, position: posMap.get(c.positionId), stage: a.stage, days });
    }
  }
  rows.sort((x, y) => y.days - x.days);
  return rows;
}

/** 近期面试与待办：未结束的人，按当前环节日期升序（无日期最后），最多 8 条 */
export function upcomingList(positions, candidates, limit = 8) {
  const flows = posFlowMap(positions);
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const rows = candidates
    .map((c) => {
      const flow = candFlow(c, flows);
      if (!flow) return null;
      const a = analyze(c, flow);
      if (a.verdict !== "doing") return null;
      const entry = c.stageStatus?.[a.stage.key];
      return {
        candidate: c,
        position: posMap.get(c.positionId),
        stage: a.stage,
        status: a.status,
        at: entry?.at || null,
        note: entry?.note || "",
      };
    })
    .filter(Boolean);
  rows.sort((x, y) => {
    if (x.at && y.at) return x.at < y.at ? -1 : x.at > y.at ? 1 : 0;
    if (x.at) return -1;
    if (y.at) return 1;
    return 0;
  });
  return rows.slice(0, limit);
}

/** 淘汰漏斗：行=岗位，列=环节类型（加签聚合）；单元格=该类型环节淘汰人数 */
export function funnel(positions, candidates) {
  const flows = posFlowMap(positions);
  return positions.map((p) => {
    const flow = flows.get(p.id) || [];
    const flowTypes = new Set(flow.map((s) => s.type));
    const cs = candidates.filter((c) => c.positionId === p.id);
    const fails = FUNNEL_TYPES.map((t) =>
      cs.filter((c) => {
        const a = analyze(c, flow);
        return a.verdict === "fail" && a.stage.type === t;
      }).length
    );
    const hrPassed = cs.filter((c) => analyze(c, flow).verdict === "pass").length;
    return {
      position: p,
      flowTypes,
      fails,
      totalFails: fails.reduce((x, y) => x + y, 0),
      hrPassed,
    };
  });
}

/** 各阶段平均停留（天）：按「后一环节」的类型归列；只统计相邻两轮都 pass 且都有 at */
export function avgStay(positions, candidates) {
  const flows = posFlowMap(positions);
  const acc = FUNNEL_TYPES.map(() => ({ diffs: [] }));
  for (const c of candidates) {
    const flow = candFlow(c, flows);
    if (!flow) continue;
    for (let i = 1; i < flow.length; i++) {
      const prev = c.stageStatus?.[flow[i - 1].key];
      const cur = c.stageStatus?.[flow[i].key];
      if (prev?.status === "pass" && cur?.status === "pass" && prev.at && cur.at) {
        const d = (new Date(cur.at + "T00:00:00") - new Date(prev.at + "T00:00:00")) / 86400000;
        if (d >= 0) {
          const col = FUNNEL_TYPES.indexOf(flow[i].type);
          if (col >= 0) acc[col].diffs.push(d);
        }
      }
    }
  }
  return acc.map((a, i) => ({
    type: FUNNEL_TYPES[i],
    samples: a.diffs.length,
    avg:
      a.diffs.length >= 2
        ? Math.round((a.diffs.reduce((x, y) => x + y, 0) / a.diffs.length) * 10) / 10
        : null,
  }));
}

/** 结论原因条目 */
export function reasonItems(positions, candidates) {
  const flows = posFlowMap(positions);
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const items = [];
  for (const c of candidates) {
    const text = (c.reason || "").trim();
    if (!text) continue;
    const flow = candFlow(c, flows);
    if (!flow) continue;
    const a = analyze(c, flow);
    if (a.verdict !== "pass" && a.verdict !== "fail") continue;
    items.push({
      name: c.name,
      position: posMap.get(c.positionId),
      stage: a.stage,
      kind: a.verdict === "fail" ? "淘汰" : "通过",
      verdict: a.verdict,
      text,
    });
  }
  return items;
}

/** 关键词归类：命中最多者胜出，同分取配置靠前者，全不命中归「其他」 */
export function groupReasons(items, groups) {
  const all = [...groups, { name: "其他", keywords: [] }];
  const result = all.map((g) => ({ name: g.name, items: [] }));
  for (const it of items) {
    let best = -1;
    let bestScore = 0;
    all.forEach((g, gi) => {
      const score = g.keywords.reduce((acc, k) => acc + (it.text.includes(k) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        best = gi;
      }
    });
    const target = bestScore > 0 ? best : all.length - 1;
    result[target].items.push(it);
  }
  return result;
}

/** 近 8 周趋势：只统计带日期的事件（初筛/电筛通过不产生事件） */
export function weeklyTrend(candidates, positions = []) {
  const flows = posFlowMap(positions);
  const d = new Date(todayStr() + "T00:00:00");
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  const weeks = [];
  for (let w = 7; w >= 0; w--) {
    const start = shiftDate(datePart(d.toISOString()), -w * 7);
    weeks.push({ start, end: shiftDate(start, 7), added: 0, passed: 0, failed: 0 });
  }
  const inWeek = (dateStr, wk) => dateStr && dateStr >= wk.start && dateStr < wk.end;
  for (const c of candidates) {
    const created = datePart(c.createdAt);
    for (const wk of weeks) if (inWeek(created, wk)) wk.added++;
    const flow = candFlow(c, flows);
    for (const s of flow) {
      const e = c.stageStatus?.[s.key];
      if (!e || !e.at) continue;
      for (const wk of weeks) {
        if (inWeek(e.at, wk)) {
          if (e.status === "pass") wk.passed++;
          if (e.status === "fail") wk.failed++;
        }
      }
    }
  }
  return weeks;
}

/** 一键周报（Markdown 四段） */
export function weeklyReport(positions, candidates, todoAlertWorkdays, today = todayStr()) {
  const flows = posFlowMap(positions);
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const start = shiftDate(today, -7);
  const lines = [];

  lines.push(`# 招聘进展周报（${start} ~ ${today}）`, "");

  lines.push("## 一、岗位进度");
  if (positions.length === 0) lines.push("- 无");
  for (const p of positions) {
    const flow = flows.get(p.id) || [];
    const cs = candidates.filter((c) => c.positionId === p.id);
    const hrPassed = cs.filter((c) => analyze(c, flow).verdict === "pass").length;
    lines.push(
      `- **${p.title}**（${(Array.isArray(p.cities) ? p.cities : []).join("、") || "城市未填"}，${POS_STATUS_LABEL[p.status] || p.status}）：在跟 ${cs.length} 人｜已通过：${flow
        .map((s) => `${s.name} ${cs.filter((c) => c.stageStatus?.[s.key]?.status === "pass").length}`)
        .join(" / ")}｜全流程通过 ${hrPassed} 人`
    );
  }

  lines.push("", "## 二、本周动态");
  const added = candidates.filter((c) => {
    const d = datePart(c.createdAt);
    return d >= start && d <= today;
  });
  const updatedRows = candidates
    .filter((c) => Object.values(c.stageStatus || {}).some((e) => e.at && e.at >= start && e.at <= today))
    .map((c) => {
      const flow = candFlow(c, flows);
      const events = Object.entries(c.stageStatus || {})
        .filter(([k, e]) => e.at && e.at >= start && e.at <= today && flow.some((s) => s.key === k))
        .sort((x, y) => (x[1].at < y[1].at ? -1 : 1));
      const last = events[events.length - 1];
      const st = last ? flow.find((s) => s.key === last[0]) : null;
      return `${c.name}（${posMap.get(c.positionId)?.title || "未知岗位"}·${st?.name || ""}）`;
    });
  const passedWeek = candidates.filter((c) => {
    const flow = candFlow(c, flows);
    const a = analyze(c, flow);
    if (a.verdict !== "pass") return false;
    const at = c.stageStatus?.[flow[flow.length - 1].key]?.at;
    return at && at >= start && at <= today;
  });
  const failedWeek = candidates.filter((c) => {
    const flow = candFlow(c, flows);
    const a = analyze(c, flow);
    if (a.verdict !== "fail") return false;
    const at = c.stageStatus?.[a.stage.key]?.at;
    return at && at >= start && at <= today;
  });
  lines.push(`- 新增候选人 ${added.length} 人${added.length ? "：" + added.map((c) => c.name).join("、") : ""}`);
  lines.push(
    `- 有状态更新 ${updatedRows.length} 人${updatedRows.length ? "：" + updatedRows.join("、") : ""}`
  );
  lines.push(
    `- 全流程通过 ${passedWeek.length} 人${passedWeek.length ? "：" + passedWeek.map((c) => c.name).join("、") : ""}；淘汰 ${failedWeek.length} 人${failedWeek.length ? "：" + failedWeek.map((c) => c.name).join("、") : ""}`
  );

  lines.push("", "## 三、风险提示");
  const overdue = overdueList(positions, candidates, todoAlertWorkdays, today);
  if (overdue.length === 0) lines.push(`- 暂无待安排超过 ${todoAlertWorkdays} 个工作日的候选人`);
  else
    for (const r of overdue)
      lines.push(`- ${r.candidate.name}（${r.position?.title || "未知岗位"}·${r.stage.name}）待安排 ${r.days} 天`);
  const paused = positions.filter((p) => p.status === "paused");
  if (paused.length) for (const p of paused) lines.push(`- 暂停岗位：${p.title}`);

  lines.push("", "## 四、下周面试安排");
  const arranged = upcomingList(positions, candidates, 999)
    .filter((r) => r.status === "doing" && r.at && r.at >= today)
    .sort((x, y) => (x.at < y.at ? -1 : 1));
  if (arranged.length === 0) lines.push("- 暂无已排期面试");
  else
    for (const r of arranged)
      lines.push(
        `- ${r.at} ${r.candidate.name} · ${r.position?.title || "未知岗位"} · ${r.stage.name}${r.note ? `（${r.note}）` : ""}`
      );

  return lines.join("\n");
}

export { progressInfo };

/**
 * 各岗位招聘漏斗指标（候选人按其实际使用的流程统计，自定义流程优先）：
 * total 全部候选人；entered 进入任一面试环节（业务初试/复试/HR/加签）的人数；
 * biz1In/biz1Pass 进入/通过业务初试；biz2In/biz2Pass 进入/通过业务复试；finalPass 全流程通过（待决策）。
 */
export function positionFunnels(positions, candidates) {
  const flows = posFlowMap(positions);
  return positions.map((p) => {
    const cs = candidates.filter((c) => c.positionId === p.id);
    let total = 0;
    let entered = 0;
    let biz1In = 0;
    let biz1Pass = 0;
    let biz2In = 0;
    let biz2Pass = 0;
    let finalPass = 0;
    for (const c of cs) {
      total += 1;
      const flow = candFlow(c, flows) || [];
      const ss = c.stageStatus || {};
      const hasRec = (type) => flow.some((s) => s.type === type && ss[s.key]?.status);
      const passed = (type) => flow.some((s) => s.type === type && ["pass", "skip"].includes(ss[s.key]?.status));
      if (hasRec("biz1") || hasRec("biz2") || hasRec("hr") || hasRec("extra")) entered += 1;
      if (hasRec("biz1")) biz1In += 1;
      if (passed("biz1")) biz1Pass += 1;
      if (hasRec("biz2")) biz2In += 1;
      if (passed("biz2")) biz2Pass += 1;
      if (analyze(c, flow).verdict === "pass") finalPass += 1;
    }
    return {
      position: p,
      total,
      entered,
      biz1In,
      biz1Pass,
      biz2In,
      biz2Pass,
      finalPass,
    };
  });
}
