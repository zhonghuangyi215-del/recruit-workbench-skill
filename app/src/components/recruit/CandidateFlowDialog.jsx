
// 个别候选人的面试流程调整弹窗：拖拽编排（与岗位弹窗同规则），只影响该候选人，不动岗位默认流程

import { useEffect, useRef, useState } from "react";
import { GripVertical, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STAGE_TYPE_LABEL } from "@/lib/recruit/constants";
import { cn } from "@/lib/utils";

const PALETTE = [
  { type: "phone", desc: "位于初筛与业务初试之间，不记日期" },
  { type: "biz2", desc: "可拖到业务初试之后的任意位置" },
  { type: "hr", desc: "与业务复试先后顺序不限" },
  { type: "extra", desc: "可加多轮，插在剩余阶段前/间/后" },
];

function nextExtraKey(flow) {
  let n = 1;
  while (flow.some((s) => s.key === `extra-${n}`)) n++;
  return `extra-${n}`;
}

const naturalRank = { screening: 0, phone: 1, biz1: 2 };
function normalizeOrder(list) {
  const fixed = list.filter((s) => naturalRank[s.type] !== undefined);
  const rest = list.filter((s) => naturalRank[s.type] === undefined);
  fixed.sort((a, b) => naturalRank[a.type] - naturalRank[b.type]);
  return [...fixed, ...rest];
}

export function CandidateFlowDialog({ open, onOpenChange, candidate, positionFlow = [], onSave }) {
  const [flow, setFlow] = useState([]);
  const [errors, setErrors] = useState([]);
  const drag = useRef(null);
  const [dropTarget, setDropTarget] = useState(null);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    if (candidate && Array.isArray(candidate.stages) && candidate.stages.length)
      setFlow(candidate.stages.map((s) => ({ ...s })));
    else setFlow((positionFlow || []).map((s) => ({ ...s })));
  }, [open, candidate, positionFlow]);

  const setInterviewer = (key, value) =>
    setFlow((f) => f.map((s) => (s.key === key ? { ...s, interviewer: value } : s)));

  const addStage = (type, insertIndex) => {
    setFlow((f) => {
      if (type === "phone") {
        if (f.some((s) => s.type === "phone")) {
          toast.info("电筛已在流程中");
          return f;
        }
        const idx = f.findIndex((s) => s.type === "biz1");
        const copy = [...f];
        copy.splice(idx, 0, { key: "phone", name: STAGE_TYPE_LABEL.phone, type: "phone", interviewer: "" });
        return copy;
      }
      if ((type === "biz2" || type === "hr") && f.some((s) => s.type === type)) {
        toast.info(`${STAGE_TYPE_LABEL[type]}已在流程中`);
        return f;
      }
      const item = {
        key: type === "extra" ? nextExtraKey(f) : type,
        name: STAGE_TYPE_LABEL[type],
        type,
        interviewer: "",
      };
      const bizIdx = f.findIndex((s) => s.type === "biz1");
      const at = insertIndex != null && insertIndex > bizIdx ? insertIndex : bizIdx + 1;
      const copy = [...f];
      copy.splice(at, 0, item);
      return copy;
    });
    setErrors([]);
  };

  const removeStage = (key) => {
    setFlow((f) => f.filter((s) => s.key !== key));
    setErrors([]);
  };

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

  const handleSave = async () => {
    const errs = [];
    flow.forEach((s) => {
      if (!s.interviewer?.trim()) errs.push(`「${s.name}」未填面试官`);
    });
    setErrors(errs);
    if (errs.length > 0) {
      toast.error("面试流程不完整：每个环节都需要一位面试官");
      return;
    }
    const ok = await onSave(normalizeOrder(flow));
    if (ok) onOpenChange(false);
  };

  const handleReset = async () => {
    const ok = await onSave([]); // 空数组 = 恢复岗位默认流程
    if (ok) onOpenChange(false);
  };

  const phoneInFlow = flow.some((s) => s.type === "phone");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>调整面试流程（仅「{candidate?.name}」）</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-gray-400">
          这里改的流程只作用于该候选人；岗位页面和其他候选人继续使用岗位默认流程
        </p>

        <div className="mt-3 grid grid-cols-[1fr_170px] gap-3">
          {/* 流程轨道 */}
          <div className="rounded-lg border bg-gray-50/60 p-3">
            <div className="flex flex-col items-stretch gap-1.5">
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
                        dropTarget?.zone === "card" && dropTarget.key === s.key && "border-blue-400 ring-1 ring-blue-300"
                      )}
                    >
                      <GripVertical size={14} className="shrink-0 text-gray-300" />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-gray-700">{s.name}</span>
                          {s.type !== "screening" && s.type !== "biz1" && (
                            <button
                              className="text-gray-300 hover:text-red-500"
                              title="移出流程"
                              onClick={() => removeStage(s.key)}
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                        <Input
                          className="mt-1 h-7 text-xs"
                          placeholder="面试官姓名（必填）"
                          value={s.interviewer || ""}
                          onChange={(e) => setInterviewer(s.key, e.target.value)}
                        />
                      </div>
                    </div>
                    {i === flow.length - 1 && (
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
                    )}
                  </div>
                );
              })}
            </div>
            {errors.length > 0 && (
              <div className="mt-2 text-xs text-red-500">{errors.join("； ")}</div>
            )}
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
                const used =
                  (type === "phone" || type === "biz2" || type === "hr") && flow.some((s) => s.type === type);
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
            <p className="mt-2 text-[11px] leading-4 text-gray-400">初筛、业务初试固定，其余环节可自由增删排序</p>
          </div>
        </div>

        <DialogFooter>
          {(candidate?.stages || []).length > 0 && (
            <Button variant="ghost" className="mr-auto text-gray-500" onClick={handleReset}>
              恢复岗位默认流程
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={handleSave}>保存流程</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
