
// 招聘跟进工作台 · 数据校验（v2：流程按岗位 stages 配置；导入 JSON 与数据自检共用，规格包 01 §6 不变量 + 02 §5）

import { flowOf } from "./derive";

const STAGE_TYPES = ["screening", "phone", "biz1", "biz2", "hr", "extra"];
const STATUSES = ["todo", "doing", "pass", "fail", "skip"]; // skip 仅兼容旧数据
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isStageKeyValid(type, key) {
  if (type === "extra") return /^extra-\d+$/.test(key);
  return key === type;
}

/** 校验岗位的 stages 配置结构，返回 issues（空即通过） */
function validateStages(stages, add) {
  if (!Array.isArray(stages)) return; // 非数组视作旧数据，交给 flowOf 回退默认流程
  if (stages.length === 0) return;
  stages.forEach((s, i) => {
    if (!s || typeof s !== "object") return add(`stages[${i}]`, "不是有效对象");
    if (!STAGE_TYPES.includes(s.type)) add(`stages[${i}].type`, `环节类型非法：${s.type}`);
    else if (!isStageKeyValid(s.type, s.key)) add(`stages[${i}].key`, `环节键「${s.key}」与类型「${s.type}」不匹配`);
    if (!s.name || !String(s.name).trim()) add(`stages[${i}].name`, "环节名称为空");
    if (!s.interviewer || !String(s.interviewer).trim()) add(`stages[${i}].interviewer`, `「${s.name || s.type}」未填面试官`);
  });
  const hasBiz1 = stages.some((s) => s?.type === "biz1");
  if (!hasBiz1) add("stages", "流程缺少业务初试（保存时是必填环节）");
}

/** 对一份候选人的 stageStatus 做不变量检查 */
function checkStageStatus(stageStatus, flow, add, where) {
  const flowKeys = flow.map((s) => s.key);
  const entries = flow.map((s) => [s.key, stageStatus[s.key], s]);
  const badKeys = Object.keys(stageStatus).filter((k) => !flowKeys.includes(k));
  for (const k of badKeys)
    add(where, `stageStatus.${k}`, `环节键不在该岗位的面试流程中（类型或流程已变更），将被忽略`);

  let activeCount = 0;
  let sawFail = false;
  let sawActive = false;
  for (const [key, e, stage] of entries) {
    if (!e) continue;
    if (!e.status || !STATUSES.includes(e.status)) {
      add(where, `stageStatus.${key}.status`, `环节状态非法：${e.status}`);
      continue;
    }
    if (e.at && !DATE_RE.test(e.at)) add(where, `stageStatus.${key}.at`, `日期格式应为 YYYY-MM-DD：${e.at}`);
    if (e.status === "todo" && e.at) add(where, `stageStatus.${key}`, "待安排的环节不应带日期");
    if (e.status === "todo" || e.status === "doing") {
      activeCount++;
      sawActive = true;
    }
    if ((e.status === "pass" || e.status === "skip") && sawActive)
      add(where, `stageStatus.${key}`, "同一时刻只能有一个环节是待安排/进行中");
    if (sawFail) add(where, `stageStatus.${key}`, "淘汰之后不应再有后续环节记录");
    if (e.status === "fail") sawFail = true;
    if ((stage?.type === "screening" || stage?.type === "phone") && e.at)
      add(where, `stageStatus.${key}`, "初筛/电筛不记日期，日期将被忽略");
  }
  if (activeCount > 1)
    add(where, "stageStatus", `有 ${activeCount} 个环节同时处于待安排/进行中，派生口径以最先出现的为准`);
}

/**
 * 校验一份待导入的 DB 形状数据。
 * 返回 issues: [{ where: "positions[0]", field: "title", message: "..." }]
 * issues 为空即通过。
 */
export function validateImportData(data) {
  const issues = [];
  const add = (where, field, message) => issues.push({ where, field, message });

  if (!data || typeof data !== "object") {
    add("$", "root", "文件内容不是 JSON 对象");
    return issues;
  }
  if (!Array.isArray(data.positions)) add("positions", "root", "positions 必须是数组");
  if (!Array.isArray(data.candidates)) add("candidates", "root", "candidates 必须是数组");
  if (issues.length) return issues;

  const positionIds = new Set();
  const flowById = new Map();

  // —— 岗位 ——
  data.positions.forEach((p, i) => {
    const where = `positions[${i}]（${p?.title || "无名称"}）`;
    if (!p || typeof p !== "object") return add(where, "root", "不是有效对象");
    if (!p.id) add(where, "id", "缺少 id");
    if (p.id && positionIds.has(p.id)) add(where, "id", `岗位 id 重复：${p.id}`);
    if (p.id) positionIds.add(p.id);
    if (!p.title || !String(p.title).trim()) add(where, "title", "岗位名称必填");
    if (p.status && !["open", "paused", "closed"].includes(p.status))
      add(where, "status", `岗位状态非法：${p.status}（应为 open/paused/closed）`);
    if (p.title && String(p.title).length > 40) add(where, "title", "岗位名称超过 40 字");
    if (p.priority && !["P0", "P1", "P2"].includes(p.priority))
      add(where, "priority", `优先级非法：${p.priority}`);
    if (p.cities !== undefined && (!Array.isArray(p.cities) || p.cities.some((x) => typeof x !== "string")))
      add(where, "cities", "城市列表必须是字符串数组");
    if (p.stages !== undefined) validateStages(p.stages, (field, message) => add(where, field, message));
    if (p.id) flowById.set(p.id, flowOf({ stages: p.stages }));
  });

  // —— 候选人 ——
  const candidateIds = new Set();
  data.candidates.forEach((c, i) => {
    let where = `candidates[${i}]`;
    if (!c || typeof c !== "object") {
      add(where, "root", "不是有效对象");
      return;
    }
    where = `candidates[${i}]（${c.name || "无姓名"}）`;
    if (!c.id) add(where, "id", "缺少 id");
    if (c.id && candidateIds.has(c.id)) add(where, "id", `候选人 id 重复：${c.id}`);
    if (c.id) candidateIds.add(c.id);
    if (!c.name || !String(c.name).trim()) add(where, "name", "姓名必填");
    if (!c.positionId) {
      add(where, "positionId", "缺少应聘岗位");
    } else if (!positionIds.has(c.positionId)) {
      add(where, "positionId", `引用的岗位不存在：${c.positionId}`);
    }
    const ss = c.stageStatus || {};
    if (typeof ss !== "object" || Array.isArray(ss)) {
      add(where, "stageStatus", "stageStatus 必须是对象");
      return;
    }
    if (c.reason && String(c.reason).length > 2000) add(where, "reason", "结论原因超过 2000 字");
    if (c.decision !== undefined && !["", "hired", "rejected"].includes(c.decision))
      add(where, "decision", `最终决策非法：${c.decision}（应为 hired/rejected）`);
    if (c.stages !== undefined) validateStages(c.stages, (field, message) => add(where, field, message));
    const flow = (Array.isArray(c.stages) && c.stages.length
      ? flowOf({ stages: c.stages })
      : c.positionId && flowById.get(c.positionId)) || flowOf(null);
    checkStageStatus(ss, flow, (field, message) => add(where, field, message), where);
  });

  // —— 字典（设置） ——
  if (data.settings?.departments !== undefined) {
    const d = data.settings.departments;
    if (!Array.isArray(d)) add("settings", "departments", "部门字典必须是数组");
    else
      d.forEach((dep, i) => {
        if (!dep?.name || !String(dep.name).trim()) add(`settings.departments[${i}]`, "name", "一级部门名称为空");
        if (dep?.children !== undefined && !Array.isArray(dep.children))
          add(`settings.departments[${i}]`, "children", "二级部门列表必须是数组");
        (dep?.children || []).forEach((c, j) => {
          if (!c?.name) add(`settings.departments[${i}].children[${j}]`, "name", "二级部门名称为空");
        });
      });
  }
  if (
    data.settings?.cities !== undefined &&
    (!Array.isArray(data.settings.cities) || data.settings.cities.some((x) => typeof x !== "string"))
  )
    add("settings", "cities", "城市字典必须是字符串数组");

  return issues;
}

/** 数据自检：基于当前内存中的数据，输出问题清单 */
export function selfCheck(positions, candidates, settings = {}) {
  const issues = [];
  const add = (where, message) => issues.push({ where, message });
  const flows = new Map(positions.map((p) => [p.id, flowOf(p)]));
  const positionIds = new Set(positions.map((p) => p.id));
  const seenPos = new Set();
  const seenCand = new Set();
  const departments = Array.isArray(settings.departments) ? settings.departments : [];
  const cityDict = Array.isArray(settings.cities) ? settings.cities : [];

  positions.forEach((p) => {
    if (seenPos.has(p.id)) add(`岗位「${p.title}」`, `id 重复：${p.id}`);
    seenPos.add(p.id);
    const isLegacy = !Array.isArray(p.stages) || p.stages.length === 0;
    if (isLegacy) add(`岗位「${p.title}」`, "未配置面试流程（按默认 5 轮展示），建议编辑岗位补全流程与面试官");
    if (departments.length > 0 && p.dept) {
      const l1 = p.dept.split("/")[0];
      const l2 = p.dept.includes("/") ? p.dept.slice(p.dept.indexOf("/") + 1) : "";
      const parent = departments.find((d) => d.name === l1);
      const known = !l2 ? !!parent : !!(parent && (parent.children || []).some((c) => c.name === l2));
      if (!known) add(`岗位「${p.title}」`, `部门「${p.dept}」不在部门字典中（选部门时不会带出面试官）`);
    }
    if (cityDict.length > 0 && (p.cities || []).some((name) => !cityDict.includes(name)))
      add(`岗位「${p.title}」`, "有工作城市不在城市字典中");
  });

  candidates.forEach((c) => {
    if (seenCand.has(c.id)) add(`候选人「${c.name}」`, `id 重复：${c.id}`);
    seenCand.add(c.id);
    if (!positionIds.has(c.positionId)) {
      add(`候选人「${c.name}」`, `引用的岗位不存在（positionId=${c.positionId}）`);
      return;
    }
    checkStageStatus(
      c.stageStatus || {},
      Array.isArray(c.stages) && c.stages.length ? flowOf({ stages: c.stages }) : flows.get(c.positionId) || [],
      (field, message) => add(`候选人「${c.name}」`, message),
      `候选人「${c.name}」`
    );
  });

  return issues;
}
