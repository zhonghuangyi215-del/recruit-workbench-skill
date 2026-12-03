
// 招聘跟进工作台 · 数据库服务层（Supabase）

import { supabase } from "@/integrations/supabase/client";

const T = {
  settings: "recruit_settings",
  positions: "recruit_positions",
  candidates: "recruit_candidates",
};

function throwIfError(res, what) {
  if (res.error) throw new Error(`${what}失败：${res.error.message}`);
  return res;
}

// —— 映射：数据库行 ↔ 应用模型（字段名对齐规格包 01-数据模型.md） ——

export function rowToPosition(r) {
  const cities = Array.isArray(r.cities)
    ? r.cities
    : r.city
      ? [r.city]
      : [];
  return {
    id: r.id,
    title: r.title || "",
    dept: r.dept || "",
    city: cities[0] || "",
    cities,
    level: r.level || "",
    priority: r.priority || "",
    status: r.status || "open",
    note: r.note || "",
    jd: r.jd || { duties: "", mustHave: "", niceToHave: "" },
    stages: Array.isArray(r.stages) ? r.stages : [],
    createdAt: r.created_at || "",
    updatedAt: r.updated_at || "",
  };
}

export function positionToRow(p, { stamp = false } = {}) {
  const cities = Array.isArray(p.cities)
    ? p.cities
    : p.city
      ? [p.city]
      : [];
  const row = {
    title: p.title,
    dept: p.dept || "",
    city: cities[0] || "",
    cities,
    level: p.level || "",
    priority: p.priority || "",
    status: p.status || "open",
    note: p.note || "",
    stages: Array.isArray(p.stages) ? p.stages : [],
    jd: {
      duties: p.jd?.duties || "",
      mustHave: p.jd?.mustHave || "",
      niceToHave: p.jd?.niceToHave || "",
    },
  };
  if (stamp) row.updated_at = new Date().toISOString();
  return row;
}

export function rowToCandidate(r) {
  return {
    id: r.id,
    name: r.name || "",
    positionId: r.position_id,
    phone: r.phone || "",
    email: r.email || "",
    resumes: Array.isArray(r.resumes) ? r.resumes : [],
    stages: Array.isArray(r.stages) ? r.stages : [],
    decision: r.decision || "",
    stageStatus: r.stage_status || {},
    reason: r.reason || "",
    note: r.note || "",
    createdAt: r.created_at || "",
    updatedAt: r.updated_at || "",
  };
}

export function candidateToRow(c, { stamp = false } = {}) {
  const row = {
    name: c.name,
    position_id: c.positionId,
    phone: c.phone || "",
    email: c.email || "",
    resumes: Array.isArray(c.resumes) ? c.resumes : [],
    stages: Array.isArray(c.stages) ? c.stages : [],
    decision: c.decision || "",
    stage_status: c.stageStatus || {},
    reason: c.reason || "",
    note: c.note || "",
  };
  if (stamp) row.updated_at = new Date().toISOString();
  return row;
}

// —— 读取 ——

export async function loadAll() {
  const [s, p, c] = await Promise.all([
    supabase.from(T.settings).select("*").order("id", { ascending: true }).limit(1),
    supabase.from(T.positions).select("*").order("created_at", { ascending: true }),
    supabase.from(T.candidates).select("*").order("created_at", { ascending: true }),
  ]);
  throwIfError(s, "读取设置");
  throwIfError(p, "读取岗位");
  throwIfError(c, "读取候选人");
  return {
    settingsRow: s.data[0] || null,
    positions: p.data.map(rowToPosition),
    candidates: c.data.map(rowToCandidate),
  };
}

// —— 设置（字典等） ——

export async function updateSettings(data) {
  const res = await supabase
    .from(T.settings)
    .update({
      todo_alert_workdays: data.todoAlertWorkdays ?? 3,
      reason_groups: Array.isArray(data.reasonGroups) ? data.reasonGroups : [],
      departments: Array.isArray(data.departments) ? data.departments : [],
      cities: Array.isArray(data.cities) ? data.cities : [],
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select()
    .single();
  throwIfError(res, "写入设置");
  return res.data;
}

// —— 岗位 ——

export async function insertPosition(p) {
  const res = await supabase.from(T.positions).insert(positionToRow(p)).select().single();
  throwIfError(res, "新建岗位");
  return rowToPosition(res.data);
}

export async function updatePosition(id, p) {
  const res = await supabase
       .from(T.positions)
    .update(positionToRow(p, { stamp: true }))
    .eq("id", id)
    .select()
    .single();
  throwIfError(res, "保存岗位");
  return rowToPosition(res.data);
}

export async function deletePositionCascade(id) {
  const rc = await supabase.from(T.candidates).delete().eq("position_id", id);
  throwIfError(rc, "删除岗位下的候选人");
  const rp = await supabase.from(T.positions).delete().eq("id", id);
  throwIfError(rp, "删除岗位");
}

// —— 候选人 ——

export async function insertCandidate(c) {
  const res = await supabase.from(T.candidates).insert(candidateToRow(c)).select().single();
  throwIfError(res, "新建候选人");
  return rowToCandidate(res.data);
}

export async function updateCandidate(id, c) {
  const res = await supabase
    .from(T.candidates)
    .update(candidateToRow(c, { stamp: true }))
    .eq("id", id)
    .select()
    .single();
  throwIfError(res, "保存候选人");
  return rowToCandidate(res.data);
}

export async function updateCandidateStageStatus(id, stageStatus) {
  const res = await supabase
    .from(T.candidates)
    .update({ stage_status: stageStatus, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  throwIfError(res, "更新环节状态");
  return rowToCandidate(res.data);
}

export async function deleteCandidate(id) {
  const res = await supabase.from(T.candidates).delete().eq("id", id);
  throwIfError(res, "删除候选人");
}

// —— 批量：导入 / 清空 ——

async function deleteAllRows() {
  const rc = await supabase.from(T.candidates).delete().gt("id", 0);
  throwIfError(rc, "清理候选人");
  const rp = await supabase.from(T.positions).delete().gt("id", 0);
  throwIfError(rp, "清理岗位");
}

export async function clearAll() {
  await deleteAllRows();
}

/** 全量替换（导入用）：positions 为应用模型数组（含画像），candidates 仍持有旧的 positionId */
export async function replaceAll(positions, candidates, settingsData) {
  await deleteAllRows();

  if (settingsData) {
    const rs = await supabase
      .from(T.settings)
      .update({
        todo_alert_workdays: settingsData.todoAlertWorkdays ?? 3,
        reason_groups: settingsData.reasonGroups || [],
        departments: Array.isArray(settingsData.departments) ? settingsData.departments : [],
        cities: Array.isArray(settingsData.cities) ? settingsData.cities : [],
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    throwIfError(rs, "写入设置");
  }

  if (positions.length === 0) return;

  const idMap = new Map(); // 旧 id → 新 DB id
  for (const p of positions) {
    const res = await supabase.from(T.positions).insert(positionToRow(p)).select().single();
    throwIfError(res, `导入岗位「${p.title}」`);
    idMap.set(p.id, res.data.id);
  }

  const rows = candidates.map((c) => {
    const row = candidateToRow(c);
    row.position_id = idMap.get(c.positionId);
    if (!row.position_id) throw new Error(`候选人「${c.name}」引用的岗位未能建立映射`);
    return row;
  });
  if (rows.length) {
    const res = await supabase.from(T.candidates).insert(rows);
    throwIfError(res, "导入候选人");
  }
}
