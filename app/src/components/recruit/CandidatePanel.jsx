
// 候选人面板（右侧抽屉）：看资料 + 改阶段 + 删除三合一（规格包 02 §3）
// v2：阶段列表来自岗位配置的面试流程；各环节可选项按阶段类型区分（初筛/电筛：待安排/进行中/通过，无日期；面试环节：+淘汰），并显示各环节面试官

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_LABEL, VERDICT_LABEL, DECISION_LABEL, stageOptions } from "@/lib/recruit/constants";
import { analyze, progressInfo, stageIdentity, todayStr } from "@/lib/recruit/derive";
import { cn } from "@/lib/utils";
import { CandidateFlowDialog } from "./CandidateFlowDialog";
import { StatusBadge, VerdictBadge } from "./StatusBadge";

function StageRow({ candidate, stage, index, flow, onSetStage, onRollback, onUpdateMeta }) {
  const a = analyze(candidate, flow);
  const identity = stageIdentity(candidate, index, flow, a);
  const entry = candidate.stageStatus?.[stage.key];
  const status = entry?.status;

  const [note, setNote] = useState(entry?.note || "");
  const [at, setAt] = useState(entry?.at || "");
  useEffect(() => {
    setNote(entry?.note || "");
    setAt(entry?.at || "");
  }, [entry]);

  if (identity === "future") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-dashed border-gray-100 px-3 py-2 text-sm text-gray-300">
        <span className="w-5 text-xs text-gray-300">{index + 1}</span>
        <span>{stage.name}</span>
        {stage.interviewer ? <span className="text-xs">面试官：{stage.interviewer}</span> : null}
        <span>未进行</span>
      </div>
    );
  }

  const isCurrent = identity === "current";
  const noDate = stage.type === "screening" || stage.type === "phone";
  const opts = stageOptions(stage.type);
  const options = isCurrent ? opts : opts.filter((st) => st === "pass" || st === "fail");

  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2.5",
        isCurrent ? "border-blue-200 bg-blue-50/40" : "border-gray-200"
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-5 text-xs text-gray-400">{index + 1}</span>
        <span className="text-sm font-medium text-gray-700">{stage.name}</span>
        {stage.interviewer && <span className="text-xs text-gray-400">面试官：{stage.interviewer}</span>}
        {status ? <StatusBadge status={status} /> : <StatusBadge />}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {options.map((st) => (
            <Button
              key={st}
              size="sm"
              variant={status === st ? "default" : "outline"}
              className={cn(
                "h-7 px-2 text-xs",
                st !== status && st === "fail" && "text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              )}
              onClick={() => onSetStage(stage.key, st)}
            >
              {STATUS_LABEL[st]}
            </Button>
          ))}
          {stage.type !== "screening" && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-gray-500"
              onClick={() => onRollback()}
            >
              退回上一轮
            </Button>
          )}
        </div>
      </div>
      {(isCurrent || identity === "done") && status && status !== "todo" && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {!noDate && (
            <div className="col-span-1">
              <Label className="text-xs text-gray-400">日期</Label>
              <Input
                type="date"
                className="h-8 text-xs"
                value={at}
                onChange={(e) => setAt(e.target.value)}
                onBlur={() => {
                  if (at !== (entry?.at || "")) onUpdateMeta(stage.key, { at });
                }}
              />
            </div>
          )}
          <div className={cn("col-span-2", noDate && "col-span-3")}>
            <Label className="text-xs text-gray-400">该环节备注</Label>
            <Input
              className="h-8 text-xs"
              placeholder="如：周三 14:00 技术面"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => {
                if (note !== (entry?.note || "")) onUpdateMeta(stage.key, { note });
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function CandidatePanel({ open, onOpenChange, candidate, position, flow, onSetStage, onRollback, onUpdateMeta, onSetReason, onSetFlow, onSetDecision, onDelete, onEditProfile, referencedNotes = [], onOpenNote }) {
  const stages = flow || [];
  const a = candidate ? analyze(candidate, stages) : null;
  const [reason, setReason] = useState("");
  const [flowEditorOpen, setFlowEditorOpen] = useState(false);
  const isCustomFlow = !!(candidate && Array.isArray(candidate.stages) && candidate.stages.length);

  useEffect(() => {
    setReason(candidate?.reason || "");
  }, [candidate?.id, candidate?.reason]);

  if (!candidate) return null;
  const progress = progressInfo(candidate, stages);
  const today = todayStr();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[520px] sm:max-w-[640px] overflow-y-auto p-0">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="flex items-center gap-2">
            <span>{candidate.name}</span>
            <span className="text-sm font-normal text-gray-400">{position?.title || "未知岗位"}</span>
          </SheetTitle>
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-gray-500">
            <span className="ml-auto flex items-center gap-2">
              <VerdictBadge verdict={a.verdict} />
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onEditProfile}>
                编辑资料
              </Button>
            </span>
          </div>
        </SheetHeader>

        <div className="px-5 py-3">
          <div className="text-muted-foreground rounded-lg bg-gray-50 px-3 py-2 text-sm border border-gray-100">
            当前环节 <b>{a.stage?.name || "—"}</b>（{STATUS_LABEL[a.status] || "—"}）· 结论 <b>{a.verdict === "pass" ? `全流程通过 · ${DECISION_LABEL[candidate.decision] || "待决策"}` : VERDICT_LABEL[a.verdict] || "推进中"}</b> · 进展 <b>{progress?.text || "—"}</b>
          </div>

          {a.verdict === "pass" && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2.5">
              <div className="mb-2 flex items-center gap-2 text-sm">
                <span className="font-medium text-gray-700">全流程通过，请做最终决策</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-xs",
                    candidate.decision === "hired"
                      ? "bg-green-100 text-green-700"
                      : candidate.decision === "rejected"
                        ? "bg-gray-200 text-gray-600"
                        : "bg-amber-100 text-amber-700"
                  )}
                >
                  {DECISION_LABEL[candidate.decision] || "待决策"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={candidate.decision === "hired" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => onSetDecision(candidate.decision === "hired" ? "" : "hired")}
                >
                  录用
                </Button>
                <Button
                  size="sm"
                  variant={candidate.decision === "rejected" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => onSetDecision(candidate.decision === "rejected" ? "" : "rejected")}
                >
                  未录用
                </Button>
                {candidate.decision && (
                  <span className="text-xs text-gray-400">点当前选项可撤销决策</span>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <InfoLine label="电话" value={candidate.phone} />
            <InfoLine label="邮箱" value={candidate.email} />
            <InfoLine label="创建时间" value={(candidate.createdAt || "").slice(0, 10)} />
          </div>

          {(candidate.resumes || []).length > 0 && (
            <div className="mt-3">
              <div className="text-xs text-gray-400">简历链接</div>
              <div className="mt-1 flex flex-col gap-1">
                {candidate.resumes.map((r, i) => (
                  <a
                    key={i}
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline text-sm truncate"
                  >
                    {r.label || "简历"} ⇒ {r.url}
                  </a>
                ))}
              </div>
            </div>
          )}

          {candidate.note && (
            <div className="mt-3">
              <div className="text-xs text-gray-400">备注</div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">{candidate.note}</p>
            </div>
          )}

          <div className="mt-5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-gray-700">面试流程推进</span>
              {isCustomFlow && (
                <span className="rounded bg-purple-50 px-1.5 py-0.5 text-xs text-purple-600">自定义流程</span>
              )}
              <Button
                size="sm"
                variant="outline"
                className="ml-auto h-7 text-xs"
                onClick={() => setFlowEditorOpen(true)}
              >
                调整流程（仅该候选人）
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {stages.map((s, i) => (
                <StageRow
                  key={s.key}
                  candidate={candidate}
                  stage={s}
                  index={i}
                  flow={stages}
                  onSetStage={onSetStage}
                  onRollback={onRollback}
                  onUpdateMeta={onUpdateMeta}
                />
              ))}
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-sm font-medium text-gray-700">引用该候选人的笔记</div>
            {referencedNotes.length ? <div className="mb-4 space-y-1.5">{referencedNotes.map((note) => <button key={note.id} type="button" onClick={() => onOpenNote?.(note.id)} className="flex w-full items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-left text-sm hover:bg-gray-100"><span className="truncate text-gray-700">{note.title || "未命名笔记"}</span><span className="shrink-0 text-xs text-gray-400">{(note.updated_at || "").slice(0, 10)}</span></button>)}</div> : <p className="mb-4 text-sm text-gray-400">暂无关联笔记</p>}
            <div className="mb-2 text-sm font-medium text-gray-700">结论原因（自由文本）</div>
            <Textarea
              rows={3}
              maxLength={2000}
              value={reason}
              placeholder="一句话写清这轮为什么通过/淘汰，分析页按关键词归类"
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => {
                if (reason !== (candidate.reason || "")) onSetReason(reason);
              }}
            />
            <p className="mt-1 text-xs text-gray-400">分析页按关键词归类，归类结果不写回这段文字</p>
          </div>

          {candidate.updatedAt && (
            <p className="mt-4 text-xs text-gray-300">最后更新 {candidate.updatedAt.slice(0, 10)}{candidate.updatedAt.slice(11, 16) ? " " + candidate.updatedAt.slice(11, 16) : ""} · 今天 {today}</p>
          )}

          <Button
            variant="outline"
            className="mt-5 w-full border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={onDelete}
          >
            删除这位候选人
          </Button>
        </div>

        <CandidateFlowDialog
          open={flowEditorOpen}
          onOpenChange={setFlowEditorOpen}
          candidate={candidate}
          positionFlow={isCustomFlow ? position?.stages || [] : flow || []}
          onSave={(stages) => onSetFlow(candidate.id, stages)}
        />
      </SheetContent>
    </Sheet>
  );
}

function InfoLine({ label, value }) {
  return (
    <div className="flex gap-2">
      <span className="w-20 shrink-0 text-xs text-gray-400">{label}</span>
      <span className="text-gray-700 truncate">{value || "—"}</span>
    </div>
  );
}
