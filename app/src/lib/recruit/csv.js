
// 招聘跟进工作台 · CSV 导出（UTF-8 BOM；\r\n 换行；含逗号/引号/换行时双引号包裹、内部引号翻倍）
// v2：候选人「各阶段状态」、岗位「面试轮次/各阶段人数」均按各岗位配置的面试流程输出

import { DECISION_LABEL, POS_STATUS_LABEL, STATUS_LABEL, VERDICT_LABEL } from "./constants";
import { analyze, datePart, flowOf } from "./derive";
import { stageCounts } from "./stats";

function csvCell(v) {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(rows) {
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function downloadFile(filename, content, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function stageSummary(c, flow) {
  return flow
    .map((s) => {
      const e = c.stageStatus?.[s.key];
      return `${s.name}=${e ? STATUS_LABEL[e.status] || e.status : "未进行"}`;
    })
    .join("; ");
}

/** 候选人 CSV（11 列，全流程通过者带最终决策），阶段列按该候选人实际使用的流程（自定义优先） */
export function buildCandidateCsv(positions, candidates) {
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const rows = [[
    "姓名", "电话", "邮箱", "应聘岗位", "当前环节", "各阶段状态", "结论", "结论原因", "最终决策",
    "简历链接", "最后更新",
  ]];
  for (const c of candidates) {
    const flow = Array.isArray(c.stages) && c.stages.length
      ? c.stages
      : flowOf(posMap.get(c.positionId));
    const a = analyze(c, flow);
    rows.push([
      c.name,
      c.phone || "",
      c.email || "",
      posMap.get(c.positionId)?.title || "",
      a.stage?.name || "",
      stageSummary(c, flow),
      VERDICT_LABEL[a.verdict] || "",
      c.reason || "",
      a.verdict === "pass" ? DECISION_LABEL[c.decision] || "待决策" : "",
      (c.resumes || []).map((r) => `${r.label}: ${r.url}`).join(" | "),
      datePart(c.updatedAt) || "",
    ]);
  }
  return toCsv(rows);
}

/** 岗位 CSV（12 列）。面试轮次含各环节面试官；在跟人数不含已结束。 */
export function buildPositionCsv(positions, candidates) {
  const counts = stageCounts(positions, candidates);
  const rows = [[
    "岗位", "部门", "城市", "职级", "优先级", "状态", "面试轮次", "在跟人数", "各阶段人数",
    "职责", "硬性要求", "加分项",
  ]];
  for (const p of positions) {
    const flow = flowOf(p);
    const cs = candidates.filter((c) => c.positionId === p.id);
    const unfinished = cs.filter((c) => analyze(c, flow).verdict === "doing").length;
    const arr = counts.get(p.id) || flow.map(() => 0);
    const cities = Array.isArray(p.cities) && p.cities.length ? p.cities : p.city ? [p.city] : [];
    rows.push([
      p.title,
      p.dept || "",
      cities.join("、"),
      p.level || "",
      p.priority || "",
      POS_STATUS_LABEL[p.status] || p.status,
      flow.map((s) => (s.interviewer ? `${s.name}(${s.interviewer})` : s.name)).join("→"),
      unfinished,
      flow.map((s, i) => `${s.name} ${arr[i]}`).join(" · "),
      p.jd?.duties || "",
      p.jd?.mustHave || "",
      p.jd?.niceToHave || "",
    ]);
  }
  return toCsv(rows);
}
