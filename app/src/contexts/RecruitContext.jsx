
// 招聘跟进工作台 · 全局状态（v2：流程来自岗位 stages 配置，改动即写回云端）

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  DEFAULT_REASON_GROUPS,
  DEFAULT_TODO_ALERT_WORKDAYS,
} from "@/lib/recruit/constants";
import { flowOf, isNoDateType, nowIso, todayStr } from "@/lib/recruit/derive";
import { validateImportData } from "@/lib/recruit/validate";
import * as db from "@/services/recruitDb";

const RecruitContext = createContext(null);

export function useRecruit() {
  const ctx = useContext(RecruitContext);
  if (!ctx) throw new Error("useRecruit 必须在 RecruitProvider 内使用");
  return ctx;
}

function defaultSettings() {
  return {
    todoAlertWorkdays: DEFAULT_TODO_ALERT_WORKDAYS,
    reasonGroups: DEFAULT_REASON_GROUPS,
    departments: [],
    cities: [],
  };
}

/** 环节状态变更：按岗位流程维护不变量（唯一活跃；todo/doing/fail 截断后续） */
export function applyStageChange(candidate, flow, stageKey, status) {
  const idx = flow.findIndex((s) => s.key === stageKey);
  const stage = flow[idx];
  if (!stage) return candidate;
  const ss = { ...(candidate.stageStatus || {}) };
  const old = ss[stageKey];
  const noDate = isNoDateType(stage.type);

  if (status === "todo") {
    ss[stageKey] = { status: "todo" }; // 待安排无日期
  } else if (status === "doing") {
    ss[stageKey] = { status: "doing", at: noDate ? undefined : old?.at, note: old?.note };
  } else {
    // pass / fail：业务轮无日期时自动记今天（初筛/电筛不记日期）
    ss[stageKey] = {
      status,
      at: noDate ? undefined : old?.at || todayStr(),
      note: old?.note,
    };
  }

  if (status === "todo" || status === "doing" || status === "fail") {
    for (let i = idx + 1; i < flow.length; i++) delete ss[flow[i].key];
  }

  return { ...candidate, stageStatus: ss, updatedAt: nowIso() };
}

/** 退回上一轮：上一环节改为进行中（保留其日期），当前环节记录删除 */
export function applyRollback(candidate, flow) {
  const idx = flow.findIndex((s) => {
    const st = candidate.stageStatus?.[s.key]?.status;
    return st !== "pass" && st !== "skip";
  });
  if (idx <= 0) return null;
  const ss = { ...(candidate.stageStatus || {}) };
  const prevKey = flow[idx - 1].key;
  const prev = ss[prevKey];
  ss[prevKey] = { status: "doing", at: prev?.at, note: prev?.note };
  for (let i = idx; i < flow.length; i++) delete ss[flow[i].key];
  return { ...candidate, stageStatus: ss, updatedAt: nowIso() };
}

export function RecruitProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [positions, setPositions] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [settings, setSettings] = useState(defaultSettings());
  const [saveState, setSaveState] = useState("saved"); // saved | saving | failed
  const retryRef = useRef(null);

  const candidatesRef = useRef([]);
  candidatesRef.current = candidates;
  const positionsRef = useRef([]);
  positionsRef.current = positions;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const flowOfCandidate = useCallback((c) => {
    if (Array.isArray(c.stages) && c.stages.length) return c.stages; // 个别候选人自定义流程
    const p = positionsRef.current.find((x) => x.id === c.positionId);
    return flowOf(p);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await db.loadAll();
      setPositions(data.positions);
      setCandidates(data.candidates);
      if (data.settingsRow) {
        setSettings({
          todoAlertWorkdays: data.settingsRow.todo_alert_workdays ?? DEFAULT_TODO_ALERT_WORKDAYS,
          reasonGroups:
            Array.isArray(data.settingsRow.reason_groups) && data.settingsRow.reason_groups.length
              ? data.settingsRow.reason_groups
              : DEFAULT_REASON_GROUPS,
          departments: data.settingsRow.departments || [],
          cities: data.settingsRow.cities || [],
        });
      }
      setLoadError(null);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const withSave = useCallback(async (fn) => {
    setSaveState("saving");
    retryRef.current = fn;
    try {
      await fn();
      setSaveState("saved");
      return true;
    } catch (e) {
      setSaveState("failed");
      toast.error(`保存失败：${e.message}`, { description: "可点击右上角「保存失败 · 重试」重试" });
      return false;
    }
  }, []);

  const retrySave = useCallback(() => {
    if (retryRef.current) retryRef.current();
  }, []);

  /** 更新设置（部门/城市字典等）：改动即写回云端 */
  const updateSettings = useCallback(
    async (patch) => {
      const merged = { ...settingsRef.current, ...patch };
      setSettings(merged);
      return withSave(async () => {
        await db.updateSettings(merged);
      });
    },
    [withSave]
  );

  // —— 岗位 ——

  const savePosition = useCallback(
    async (data, id) => {
      return withSave(async () => {
        if (id) {
          const updated = await db.updatePosition(id, data);
          setPositions((arr) => arr.map((p) => (p.id === id ? updated : p)));
        } else {
          const created = await db.insertPosition(data);
          setPositions((arr) => [...arr, created]);
        }
      });
    },
    [withSave]
  );

  const deletePosition = useCallback(
    async (id) => {
      return withSave(async () => {
        await db.deletePositionCascade(id);
        setPositions((arr) => arr.filter((p) => p.id !== id));
        setCandidates((arr) => arr.filter((c) => c.positionId !== id));
      });
    },
    [withSave]
  );

  // —— 候选人资料（编辑不改阶段状态与结论原因） ——

  const saveCandidate = useCallback(
    async (data, id) => {
      return withSave(async () => {
        if (id) {
          const existing = candidatesRef.current.find((c) => c.id === id);
          const merged = { ...(existing || {}), ...data };
          const updated = await db.updateCandidate(id, merged);
          setCandidates((arr) => arr.map((c) => (c.id === id ? updated : c)));
        } else {
          // 创建时快照岗位当前流程：之后岗位再改流程不影响这位候选人（快照隔离）
          const pos = positionsRef.current.find((p) => p.id === data.positionId);
          const snapshot =
            Array.isArray(data.stages) && data.stages.length
              ? data.stages
              : pos
                ? flowOf(pos).map((s) => ({ ...s }))
                : [];
          const created = await db.insertCandidate({ ...data, stages: snapshot });
          setCandidates((arr) => [...arr, created]);
        }
      });
    },
    [withSave]
  );

  const deleteCandidate = useCallback(
    async (id) => {
      return withSave(async () => {
        await db.deleteCandidate(id);
        setCandidates((arr) => arr.filter((c) => c.id !== id));
      });
    },
    [withSave]
  );

  // —— 环节状态（按候选人所属岗位的流程） ——

  const setStage = useCallback(
    async (candidateId, stageKey, status) => {
      const target = candidatesRef.current.find((c) => c.id === candidateId);
      if (!target) return false;
      const flow = flowOfCandidate(target);
      const next = applyStageChange(target, flow, stageKey, status);
      setCandidates((arr) => arr.map((c) => (c.id === candidateId ? next : c)));
      return withSave(async () => {
        await db.updateCandidateStageStatus(candidateId, next.stageStatus);
      });
    },
    [withSave, flowOfCandidate]
  );

  const rollbackStage = useCallback(
    async (candidateId) => {
      const target = candidatesRef.current.find((c) => c.id === candidateId);
      if (!target) return false;
      const flow = flowOfCandidate(target);
      const next = applyRollback(target, flow);
      if (!next) return false;
      setCandidates((arr) => arr.map((c) => (c.id === candidateId ? next : c)));
      return withSave(async () => {
        await db.updateCandidateStageStatus(candidateId, next.stageStatus);
      });
    },
    [withSave, flowOfCandidate]
  );

  /** 环节日期/备注失焦提交（初筛/电筛无日期） */
  const updateStageMeta = useCallback(
    async (candidateId, stageKey, { at, note }) => {
      const target = candidatesRef.current.find((c) => c.id === candidateId);
      if (!target) return false;
      const flow = flowOfCandidate(target);
      const stage = flow.find((s) => s.key === stageKey);
      if (!stage) return false;
      const entry = target.stageStatus?.[stageKey];
      if (!entry) return false;
      const newEntry = { ...entry };
      if (at !== undefined) {
        if (entry.status === "todo" || isNoDateType(stage.type)) newEntry.at = undefined;
        else newEntry.at = at || undefined;
      }
      if (note !== undefined) newEntry.note = note || undefined;
      const ss = { ...target.stageStatus, [stageKey]: newEntry };
      const next = { ...target, stageStatus: ss, updatedAt: nowIso() };
      setCandidates((arr) => arr.map((c) => (c.id === candidateId ? next : c)));
      return withSave(async () => {
        await db.updateCandidateStageStatus(candidateId, ss);
      });
    },
    [withSave, flowOfCandidate]
  );

  const setReason = useCallback(
    async (candidateId, reason) => {
      const target = candidatesRef.current.find((c) => c.id === candidateId);
      if (!target) return false;
      const next = { ...target, reason, updatedAt: nowIso() };
      setCandidates((arr) => arr.map((c) => (c.id === candidateId ? next : c)));
      return withSave(async () => {
        await db.updateCandidate(candidateId, next);
      });
    },
    [withSave]
  );

  /** 个别候选人自定义面试流程（不影响岗位默认流程）；传空数组恢复岗位流程 */
  const setCandidateFlow = useCallback(
    async (candidateId, stages) => {
      const target = candidatesRef.current.find((c) => c.id === candidateId);
      if (!target) return false;
      const clean = Array.isArray(stages) && stages.length ? stages : [];
      const next = { ...target, stages: clean, updatedAt: nowIso() };
      setCandidates((arr) => arr.map((c) => (c.id === candidateId ? next : c)));
      return withSave(async () => {
        await db.updateCandidate(candidateId, next);
      });
    },
    [withSave]
  );

  /** 全流程通过后的最终决策：hired 录用 / rejected 未录用；"" 待决策 */
  const setDecision = useCallback(
    async (candidateId, decision) => {
      const target = candidatesRef.current.find((c) => c.id === candidateId);
      if (!target) return false;
      const next = { ...target, decision: decision || "", updatedAt: nowIso() };
      setCandidates((arr) => arr.map((c) => (c.id === candidateId ? next : c)));
      return withSave(async () => {
        await db.updateCandidate(candidateId, next);
      });
    },
    [withSave]
  );

  // —— 导入 / 清空 ——

  const importData = useCallback(
    async (raw) => {
      let data = raw;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return { ok: false, issues: [{ where: "$", message: "文件不是合法 JSON" }] };
        }
      }
      const issues = validateImportData(data);
      if (issues.length > 0) return { ok: false, issues };
      if (!Array.isArray(data.positions) || !Array.isArray(data.candidates)) {
        return { ok: false, issues: [{ where: "$", message: "数据结构不完整" }] };
      }
      const ok = await withSave(async () => {
        await db.replaceAll(data.positions, data.candidates, {
          stages: undefined,
          todoAlertWorkdays: data.settings?.todoAlertWorkdays,
          reasonGroups: data.settings?.reasonGroups,
          departments: data.settings?.departments,
          cities: data.settings?.cities,
        });
      });
      if (ok) await refresh();
      return { ok, issues: ok ? [] : [{ where: "$", message: "写入云端数据库失败，可重试" }] };
    },
    [withSave, refresh]
  );

  const clearAllData = useCallback(async () => {
    const ok = await withSave(async () => {
      await db.clearAll();
    });
    if (ok) {
      setPositions([]);
      setCandidates([]);
    }
    return ok;
  }, [withSave]);

  const value = {
    loading,
    loadError,
    positions,
    candidates,
    settings,
    saveState,
    retrySave,
    refresh,
    savePosition,
    deletePosition,
    saveCandidate,
    deleteCandidate,
    setStage,
    rollbackStage,
    updateStageMeta,
    setReason,
    setCandidateFlow,
    setDecision,
    updateSettings,
    importData,
    clearAllData,
    flowOf,
  };

  return <RecruitContext.Provider value={value}>{children}</RecruitContext.Provider>;
}
