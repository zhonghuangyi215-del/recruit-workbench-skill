
// 招聘跟进工作台 · 派生规则（v2：流程来自候选人所属岗位的 stages 配置）

import { NON_DATE_TYPES, STAGE_TYPE_LABEL } from "./constants";

export function datePart(iso) {
  return (iso || "").slice(0, 10);
}

export function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function shiftDate(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function isNoDateType(type) {
  return NON_DATE_TYPES.includes(type);
}

/** 取岗位的面试流程；旧数据/异常数据回退到默认 5 轮 */
export function flowOf(position) {
  if (position && Array.isArray(position.stages) && position.stages.length > 0) {
    const seen = new Set();
    return position.stages
      .filter((s) => s && s.key)
      .map((s) => ({
        key: s.key,
        name: s.name || STAGE_TYPE_LABEL[s.type] || s.key,
        type: s.type || typeOfKey(s.key),
        interviewer: s.interviewer || "",
      }))
      .filter((s) => {
        if (seen.has(s.key)) return false;
        seen.add(s.key);
        return true;
      });
  }
  return defaultFlow();
}

export function typeOfKey(key) {
  if (String(key).startsWith("extra-")) return "extra";
  return ["screening", "phone", "biz1", "biz2", "hr"].includes(key) ? key : "extra";
}

/** 候选人流程快照是否与岗位当前流程不一致（仅不一致时才标「自定义流程」） */
export function isFlowCustomized(candidate, position) {
  const cStages = candidate && Array.isArray(candidate.stages) ? candidate.stages.filter((s) => s && s.key) : [];
  if (!cStages.length) return false;
  return JSON.stringify(flowOf({ stages: cStages })) !== JSON.stringify(flowOf(position));
}

/** 旧数据兼容的默认流程（完整 5 轮，无面试官） */
export function defaultFlow() {
  return ["screening", "phone", "biz1", "biz2", "hr"].map((type) => ({
    key: type,
    name: STAGE_TYPE_LABEL[type],
    type,
    interviewer: "",
  }));
}

/** 新建岗位的初始流程：初筛 + 业务初试（其余拖入） */
export function newPositionFlow() {
  return ["screening", "biz1"].map((type) => ({
    key: type,
    name: STAGE_TYPE_LABEL[type],
    type,
    interviewer: "",
  }));
}

/**
 * 分析候选人：沿岗位流程推进。
 * 没有记录 = 未进行（视作待安排）；skip 兼容旧数据当通过处理。
 */
export function analyze(c, flow) {
  const list = flow;
  for (let i = 0; i < list.length; i++) {
    const s = c.stageStatus?.[list[i].key]?.status;
    if (s === "fail") return { verdict: "fail", index: i, stage: list[i], status: "fail", decision: c.decision || "" };
    if (s === "pass" || s === "skip") continue;
    return { verdict: "doing", index: i, stage: list[i], status: s === "doing" ? "doing" : "todo", decision: c.decision || "" };
  }
  return { verdict: "pass", index: list.length - 1, stage: list[list.length - 1], status: "pass", decision: c.decision || "" };
}

/** 环节身份：done / current / future（全流程通过时全部 done） */
export function stageIdentity(c, i, flow, a = null) {
  const r = a || analyze(c, flow);
  if (r.verdict === "pass") return "done";
  if (i < r.index) return "done";
  if (i === r.index) return "current";
  return "future";
}

/** 工作日差：两端都不算，只数中间的周一至周五（不排除法定节假日） */
export function workdaysBetween(a, b) {
  if (!a || !b) return 0;
  const d1 = new Date(a + "T00:00:00");
  const d2 = new Date(b + "T00:00:00");
  if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 <= d1) return 0;
  let count = 0;
  const cur = new Date(d1);
  cur.setDate(cur.getDate() + 1);
  let guard = 0;
  while (cur < d2 && guard < 4000) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return count;
}

/** 待安排起点：当前环节之前最近的环节日期；没有就用 createdAt */
export function todoAnchor(c, flow, idx) {
  let anchor = null;
  for (let i = 0; i < idx; i++) {
    const at = c.stageStatus?.[flow[i].key]?.at;
    if (at && (!anchor || at > anchor)) anchor = at;
  }
  return anchor || datePart(c.createdAt) || datePart(c.updatedAt) || todayStr();
}

/** 当前环节为待安排时的待安排天数；否则返回 null */
export function todoDays(c, flow, today = todayStr()) {
  const a = analyze(c, flow);
  if (a.verdict !== "doing" || a.status !== "todo") return null;
  return workdaysBetween(todoAnchor(c, flow, a.index), today);
}

/** 候选人「进展」列文案 */
export function progressInfo(c, flow, today = todayStr()) {
  const a = analyze(c, flow);
  if (a.verdict === "pass") return { text: "面试通过", tone: "pass" };
  if (a.verdict === "fail") return { text: "已淘汰", tone: "fail" };
  const entry = c.stageStatus?.[a.stage.key];
  if (a.status === "doing") {
    if (isNoDateType(a.stage.type)) return { text: "进行中", tone: "doing" };
    return { text: entry?.at ? entry.at.slice(5) : "日期未定", tone: "doing" };
  }
  const n = workdaysBetween(todoAnchor(c, flow, a.index), today);
  return { text: n === 0 ? "待安排（今天）" : `待安排 ${n} 天`, tone: "todo" };
}

/** 结论中文名 */
export function verdictOf(c, flow) {
  return analyze(c, flow).verdict;
}

/** 候选人统一状态键（总览卡片与候选人筛选共用口径）：
 *  todo 待安排 / doing 进行中 / fail 已淘汰（含最终未录用）/
 *  pending 待决策（全流程通过、尚未决策）/ hired 最终录用 */
export function statusKeyOf(c, flow) {
  const decision = c.decision || "";
  if (decision === "hired") return "hired";
  if (decision === "rejected") return "fail";
  const a = analyze(c, flow);
  if (a.verdict === "pass") return "pending";
  if (a.verdict === "fail") return "fail";
  return a.status === "doing" ? "doing" : "todo";
}
