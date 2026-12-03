
// 新建/编辑岗位弹窗：拖拽式面试流程安排 + 面试官（v3：部门/城市从字典选择，选部门自动带出四环节面试官）

import { useEffect, useRef, useState } from "react";
import { GripVertical, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DEPT_STAGE_TYPES, PRIORITIES, STAGE_TYPE_LABEL } from "@/lib/recruit/constants";
import { defaultFlow, newPositionFlow } from "@/lib/recruit/derive";
import { cn } from "@/lib/utils";

const EMPTY = {
  title: "", dept: "", cities: [], level: "",
  priority: "", status: "open",
  note: "",
  duties: "", mustHave: "", niceToHave: "",
};

const PALETTE = [
  { type: "phone", desc: "位于初筛与业务初试之间，不记日期" },
  { type: "biz2", desc: "可拖到业务初试之后的任意位置，面试官可由部门带出" },
  { type: "hr", desc: "与业务复试先后顺序不限，面试官可由部门带出" },
  { type: "extra", desc: "可加多轮，插在剩余阶段前/间/后" },
];

function nextExtraKey(flow) {
  let n = 1;
  while (flow.some((s) => s.key === `extra-${n}`)) n++;
  return `extra-${n}`;
}

/** 按部门字典记录，把四类环节的面试官填进流程（字典为空值的环节保持原值） */
function applyDeptInterviewers(flow, record) {
  if (!record) return flow;
  const iv = record.interviewers || {};
  return flow.map((s) =>
    DEPT_STAGE_TYPES.includes(s.type) && iv[s.type] && iv[s.type].trim()
      ? { ...s, interviewer: iv[s.type].trim() }
      : s
  );
}

export function PositionDialog({ open, onOpenChange, editing, positions, onSave, departments = [], cities = [] }) {
  const [form, setForm] = useState(EMPTY);
  const [flow, setFlow] = useState([]);
  const [titleError, setTitleError] = useState(false);
  const [flowErrors, setFlowErrors] = useState([]);
  const drag = useRef(null); // { kind: "palette" | "flow", type, key }
  const [dropTarget, setDropTarget] = useState(null); // { zone / key }

  useEffect(() => {
    if (!open) return;
    setTitleError(false);
    setFlowErrors([]);
    if (editing) {
      setForm({
        title: editing.title || "",
        dept: editing.dept || "",
        cities:
          Array.isArray(editing.cities) && editing.cities.length
            ? editing.cities
            : editing.city
              ? [editing.city]
              : [],
        level: editing.level || "",
        priority: editing.priority || "",
        status: editing.status || "open",
        note: editing.note || "",
        duties: editing.jd?.duties || "",
        mustHave: editing.jd?.mustHave || "",
        niceToHave: editing.jd?.niceToHave || "",
      });
      setFlow(
        Array.isArray(editing.stages) && editing.stages.length
          ? editing.stages.map((s) => ({ ...s, interviewer: s.interviewer || "" }))
          : defaultFlow()
      );
    } else {
      setForm(EMPTY);
      setFlow(newPositionFlow()); // 默认：初筛 + 业务初试
    }
  }, [open, editing]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  // —— 部门（级联：一级 → 可选二级，选好后带出面试官） ——

  const splitDept = () => {
    const idx = (form.dept || "").indexOf("/");
    return idx === -1 ? [form.dept || "", ""] : [form.dept.slice(0, idx), form.dept.slice(idx + 1)];
  };
  const [deptL1, deptL2] = splitDept();

  const findDeptRecord = (l1, l2) => {
    const parent = departments.find((d) => d.name === l1);
    if (!parent) return null;
    if (!l2) return parent;
    return (parent.children || []).find((c) => c.name === l2) || null;
  };

  const handleDeptChange = (l1, l2) => {
    const dept = l1 && l2 ? `${l1}/${l2}` : l1 || "";
    setForm((f) => ({ ...f, dept }));
    const record = findDeptRecord(l1, l2);
    if (!record) return;
    setFlow((f) => applyDeptInterviewers(f, record));
    const filled = DEPT_STAGE_TYPES.filter((t) => record.interviewers?.[t]);
    if (filled.length) toast.success(`已按「${l2 || l1}」带出 ${filled.length} 个环节的面试官`);
  };

  // —— 城市（多选，来自城市字典） ——

  const toggleCity = (name) => {
    setForm((f) => ({
      ...f,
      cities: f.cities.includes(name) ? f.cities.filter((x) => x !== name) : [...f.cities, name],
    }));
  };

  // —— 流程操作 ——

  const addStage = (type, insertIndex) => {
    setFlow((f) => {
      if (type === "phone") {
        if (f.some((s) => s.type === "phone")) {
          toast.info("电筛已在流程中");
          return f;
        }
        const idx = f.findIndex((s) => s.type === "biz1"); // 插到业务初试前
        const copy = [...f];
        copy.splice(idx, 0, { key: "phone", name: STAGE_TYPE_LABEL.phone, type: "phone", interviewer: "" });
        return copy;
      }
      if ((type === "biz2" || type === "hr") && f.some((s) => s.type === type)) {
        toast.info(`${STAGE_TYPE_LABEL[type]}已在流程中`);
        return f;
      }
      // 部门字典里有的环节，默认带出该部门对应面试官
      const deptRecord = findDeptRecord(...splitDept());
      const preset = DEPT_STAGE_TYPES.includes(type) ? deptRecord?.interviewers?.[type] || "" : "";
      const item = {
        key: type === "extra" ? nextExtraKey(f) : type,
        name: STAGE_TYPE_LABEL[type],
        type,
        interviewer: preset,
      };
      const bizIdx = f.findIndex((s) => s.type === "biz1");
      const at = insertIndex != null && insertIndex > bizIdx ? insertIndex : bizIdx + 1;
      const copy = [...f];
      copy.splice(at, 0, item);
      return copy;
    });
    setFlowErrors([]);
  };

  const removeStage = (key) => {
    setFlow((f) => f.filter((s) => s.key !== key));
    setFlowErrors([]);
  };

  const setInterviewer = (key, value) => {
    setFlow((f) => f.map((s) => (s.key === key ? { ...s, interviewer: value } : s)));
  };

  /** 拖拽落点：流程卡之间重排 / 素材拖入尾部 / 拖回素材区移除 */
  const handleDropOnCard = (targetKey) => {
    const payload = drag.current;
    if (!payload) return;
    setDropTarget(null);
    if (payload.kind === "flow") {
      setFlow((f) => {
        const from = f.findIndex((s) => s.key === payload.key);
        const to = f.findIndex((s) => s.key === targetKey);
        if (from < 0 || to < 0 || from === to) return f;
        const copy = [...f];
        const [moved] = copy.splice(from, 1);
        const insertAt = copy.findIndex((s) => s.key === targetKey);
        copy.splice(insertAt, 0, moved);
        return normalizeOrder(copy);
      });
    } else {
      const toIndex = flow.findIndex((s) => s.key === targetKey);
      addStage(payload.type, toIndex);
    }
  };

  const handleDropOnTail = () => {
    const payload = drag.current;
    if (!payload) return;
    setDropTarget(null);
    if (payload.kind === "palette") addStage(payload.type, flow.length);
    else {
      setFlow((f) => {
        const from = f.findIndex((s) => s.key === payload.key);
        if (from < 0) return f;
        const copy = [...f];
        const [moved] = copy.splice(from, 1);
        copy.push(moved);
        return normalizeOrder(copy);
      });
    }
  };

  const handleDropOnPalette = () => {
    const payload = drag.current;
    setDropTarget(null);
    if (payload?.kind === "flow") removeStage(payload.key);
  };

  const handleDropOnPhoneSlot = () => {
    const payload = drag.current;
    setDropTarget(null);
    if (payload?.kind === "palette" && payload.type === "phone") addStage("phone");
  };

  const naturalRank = { screening: 0, phone: 1, biz1: 2 };
  function normalizeOrder(list) {
    const fixed = list.filter((s) => naturalRank[s.type] !== undefined);
    const rest = list.filter((s) => naturalRank[s.type] === undefined);
    fixed.sort((a, b) => naturalRank[a.type] - naturalRank[b.type]);
    return [...fixed, ...rest];
  }

  const handleSave = async () => {
    if (!form.title.trim()) {
      setTitleError(true);
      return;
    }
    const errs = [];
    flow.forEach((s) => {
      if (!s.interviewer.trim()) errs.push(`「${s.name}」未填面试官`);
    });
    setFlowErrors(errs);
    if (errs.length > 0) {
      toast.error("面试流程不完整：每个环节都需要一位面试官");
      return;
    }

    const ok = await onSave(
      {
        title: form.title.trim(),
        dept: form.dept.trim(),
        cities: form.cities,
        level: form.level.trim(),
        priority: form.priority,
        status: form.status,
        note: form.note,
        stages: normalizeOrder(flow),
        jd: {
          duties: form.duties,
          mustHave: form.mustHave,
          niceToHave: form.niceToHave,
        },
      },
      editing?.id
    );
    if (ok) onOpenChange(false);
  };

  const phoneInFlow = flow.some((s) => s.type === "phone");
  const parentDept = departments.find((d) => d.name === deptL1);
  const l1Known = !deptL1 || !!parentDept;
  const l2Known = !deptL2 || (parentDept || { children: [] }).children?.some((c) => c.name === deptL2);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "编辑岗位" : "新建岗位"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2">
            <Label>岗位名称 *</Label>
            <Input
              value={form.title}
              maxLength={40}
              className={titleError ? "border-red-400" : ""}
              onChange={(e) => { setTitleError(false); set("title")(e.target.value); }}
              placeholder="如：高级前端工程师"
            />
            {titleError && <p className="mt-1 text-xs text-red-500">岗位名称必填</p>}
          </div>
          <div>
            <Label>一级部门</Label>
            <Select
              value={deptL1 || "none"}
              onValueChange={(v) => handleDeptChange(v === "none" ? "" : v, "")}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">未指定</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.name} value={d.name}>{d.name}</SelectItem>
                ))}
                {!l1Known && <SelectItem value={deptL1}>{deptL1}（字典外）</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>二级部门</Label>
            <Select
              value={deptL2 || "none"}
              disabled={!deptL1}
              onValueChange={(v) => handleDeptChange(deptL1, v === "none" ? "" : v)}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">仅一级部门</SelectItem>
                {( parentDept?.children || []).map((c) => (
                  <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                ))}
                {deptL1 && !l2Known && deptL2 && <SelectItem value={deptL2}>{deptL2}（字典外）</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>职级</Label>
            <Input value={form.level} onChange={(e) => set("level")(e.target.value)} placeholder="如 P7" />
          </div>
          <div>
            <Label>优先级</Label>
            <Select value={form.priority || "none"} onValueChange={(v) => set("priority")(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>状态</Label>
            <Select value={form.status} onValueChange={set("status")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="open">在招</SelectItem>
                <SelectItem value="paused">暂停</SelectItem>
                <SelectItem value="closed">关闭</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* —— 城市（多选，来自字典） —— */}
        <div className="mt-3">
          <Label>城市（可多选{cities.length === 0 ? "，字典为空可先手输" : ""}）</Label>
          {cities.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {cities.map((name) => {
                const on = form.cities.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleCity(name)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs",
                      on
                        ? "border-blue-500 bg-blue-500 text-white"
                        : "border-gray-200 bg-white text-gray-600 hover:border-blue-300"
                    )}
                  >
                    {name}
                  </button>
                );
              })}
              <span className="self-center text-xs text-gray-400">
                已选 {form.cities.length} 个{form.cities.length > 0 ? "：" + form.cities.join("、") : ""}
              </span>
            </div>
          ) : (
            <Input
              className="mt-1"
              placeholder="城市（多个用顿号分隔）"
              value={form.cities.join("、")}
              onChange={(e) =>
                set("cities")(
                  e.target.value
                    .split(/[、,，]/)
                    .map((x) => x.trim())
                    .filter(Boolean)
                )
              }
            />
          )}
        </div>

        {/* —— 面试流程安排（拖拽） —— */}
        <div className="mt-5">
          <div className="mb-2 text-sm font-medium text-gray-700">面试流程安排（拖拽编排） *</div>
          <div className="grid grid-cols-[1fr_170px] gap-3">
            {/* 流程轨道 */}
            <div className="rounded-lg border bg-gray-50/60 p-3">
              <div className="flex flex-col items-stretch gap-1.5">
                {flow.length === 0 && (
                  <p className="py-6 text-center text-xs text-gray-400">流程至少需要初筛与业务初试</p>
                )}
                {flow.map((s, i) => {
                  const isPhoneSlot = s.type === "biz1" && !phoneInFlow;
                  return (
                    <div key={s.key} className="flex flex-col">
                      {isPhoneSlot && (
                        <div
                          className={cn(
                            "mb-1.5 flex items-center justify-center rounded border border-dashed px-2 py-1.5 text-xs",
                            dropTarget?.zone === "phone"
                              ? "border-blue-400 bg-blue-100/70 text-blue-600"
                              : "border-gray-300 text-gray-400"
                          )}
                          onDragOver={(e) => {
                            if (drag.current?.kind === "palette" && drag.current.type === "phone") {
                              e.preventDefault();
                              setDropTarget({ zone: "phone" });
                            }
                          }}
                          onDragLeave={() => setDropTarget(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropOnPhoneSlot();
                          }}
                        >
                          拖「电筛」到这里（可选）
                        </div>
                      )}
                      <div
                        draggable
                        onDragStart={() => { drag.current = { kind: "flow", key: s.key }; }}
                        onDragEnd={() => { drag.current = null; setDropTarget(null); }}
                        onDragOver={(e) => {
                          if (drag.current) {
                            e.preventDefault();
                            e.stopPropagation();
                            setDropTarget({ zone: "card", key: s.key });
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDropOnCard(s.key);
                        }}
                        className={cn(
                          "flex items-center gap-2 rounded-md border bg-white px-2.5 py-2 shadow-sm",
                          dropTarget?.zone === "card" && dropTarget.key === s.key && "border-blue-400 ring-1 ring-blue-300",
                          i === flow.length - 1 && dropTarget?.zone === "tail" && "border-b-2 border-b-blue-300"
                        )}
                      >
                        <GripVertical size={14} className="shrink-0 text-gray-300" />
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium text-gray-700">{s.name}</span>
                            {s.type !== "screening" && s.type !== "biz1" && (
                              <button
                                className="text-gray-300 hover:text-red-500"
                                title="移出流程（拖回右侧素材区也可）"
                                onClick={() => removeStage(s.key)}
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                          <Input
                            className="mt-1 h-7 text-xs"
                            placeholder="面试官姓名（必填）"
                            value={s.interviewer}
                            onChange={(e) => setInterviewer(s.key, e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div
                  className={cn(
                    "mt-1.5 flex items-center justify-center rounded border border-dashed px-2 py-2 text-xs",
                    dropTarget?.zone === "tail"
                      ? "border-blue-400 bg-blue-100/70 text-blue-600"
                      : "border-gray-300 text-gray-400"
                  )}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget({ zone: "tail" });
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnTail();
                  }}
                >
                  拖到这里加到流程末尾
                </div>
              </div>
              {flowErrors.length > 0 && (
                <div className="mt-2 text-xs text-red-500">{flowErrors.join("； ")}</div>
              )}
              <p className="mt-2 text-xs text-gray-400">
                初筛 →（电筛）→ 业务初试的顺序固定；业务初试之后可自由编排业务复试、HR面试与加签面试。选择部门后会自动带出初筛/业务初试/业务复试/HR面试的面试官
              </p>
            </div>

            {/* 素材区 */}
            <div
              className="rounded-lg border border-dashed bg-white p-2"
              onDragOver={(e) => {
                if (drag.current?.kind === "flow") e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnPalette();
              }}
            >
              <div className="mb-1.5 px-1 text-xs text-gray-400">拖入流程 / 点 + 添加</div>
              <div className="flex flex-col gap-1.5">
                {PALETTE.map(({ type, desc }) => {
                  const used = (type === "phone" || type === "biz2" || type === "hr") && flow.some((s) => s.type === type);
                  return (
                    <div
                      key={type}
                      draggable={!used}
                      onDragStart={() => { drag.current = { kind: "palette", type }; }}
                      onDragEnd={() => { drag.current = null; setDropTarget(null); }}
                      title={desc}
                      className={cn(
                        "flex items-center gap-1 rounded border px-2 py-1.5 text-xs",
                        used
                          ? "cursor-not-allowed border-gray-100 text-gray-300"
                          : "cursor-grab border-gray-200 bg-gray-50 text-gray-600 hover:border-blue-300"
                      )}
                    >
                      <GripVertical size={12} className="text-gray-300" />
                      {STAGE_TYPE_LABEL[type]}
                      {!used && (
                        <button
                          className="ml-auto text-gray-400 hover:text-blue-500"
                          onClick={() => addStage(type)}
                          title={desc}
                        >
                          <Plus size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] leading-4 text-gray-400">把流程中的卡拖回这里可移除该环节（初筛、业务初试固定）</p>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <Label>职责</Label>
            <Textarea rows={2} value={form.duties} onChange={(e) => set("duties")(e.target.value)} />
          </div>
          <div>
            <Label>硬性要求</Label>
            <Textarea rows={2} value={form.mustHave} onChange={(e) => set("mustHave")(e.target.value)} />
          </div>
          <div>
            <Label>加分项</Label>
            <Textarea rows={2} value={form.niceToHave} onChange={(e) => set("niceToHave")(e.target.value)} />
          </div>
          <div>
            <Label>备注</Label>
            <Textarea rows={2} value={form.note} onChange={(e) => set("note")(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={handleSave}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
