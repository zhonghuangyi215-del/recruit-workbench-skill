
// 页签一：总览（KPI + 近期面试与待办 + 风险提示，规格包 02 §1）

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRecruit } from "@/contexts/RecruitContext";
import { kpis, overdueList, upcomingList } from "@/lib/recruit/stats";
import { flowOf, todayStr } from "@/lib/recruit/derive";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/recruit/StatusBadge";
import { CandidatePanel } from "@/components/recruit/CandidatePanel";
import { ConfirmDialog } from "@/components/recruit/ConfirmDialog";

export function OverviewTab({ onNewPosition, onNavigate, onEditCandidate }) {
  const {
    positions,
    candidates,
    settings,
    deleteCandidate,
    setStage,
    rollbackStage,
    updateStageMeta,
    setReason,
    setCandidateFlow,
    setDecision,
  } = useRecruit();

  // 点击近期面试/风险提示中的候选人 → 右侧打开可编辑面板（与候选人页同一面板、同一数据）
  const [panelId, setPanelId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const posMap = useMemo(() => new Map(positions.map((p) => [p.id, p])), [positions]);
  const panelCandidate = candidates.find((c) => c.id === panelId) || null;
  const panelFlow = panelCandidate
    ? Array.isArray(panelCandidate.stages) && panelCandidate.stages.length
      ? panelCandidate.stages
      : flowOf(posMap.get(panelCandidate.positionId) || {})
    : [];

  const handleDelete = async () => {
    if (!confirmDelete) return;
    await deleteCandidate(confirmDelete.id);
    if (panelId === confirmDelete.id) setPanelId(null);
    setConfirmDelete(null);
  };

  const today = todayStr();
  const k = kpis(positions, candidates);
  const upcoming = upcomingList(positions, candidates);
  const overdue = overdueList(positions, candidates, settings.todoAlertWorkdays, today);

  // 点击卡片直接跳转：前两张去岗位/候选人页，后四张带状态筛选去候选人页
  const go = (tab, status) => () => onNavigate && onNavigate(tab, status);
  const cards = [
    { label: "在招岗位", value: `${k.openPositions}`, sub: `/ 全部 ${k.totalPositions} 个`, onClick: go("positions") },
    { label: "在跟候选人", value: `${k.total}`, sub: "全部在跟候选人", onClick: go("candidates") },
    { label: "待安排", value: `${k.pending}`, sub: "当前环节待安排", onClick: go("candidates", "todo") },
    { label: "面试进行中", value: `${k.doing}`, sub: "当前环节进行中", onClick: go("candidates", "doing") },
    { label: "已淘汰", value: `${k.failed}`, sub: "某轮淘汰或最终未录用", onClick: go("candidates", "fail") },
    { label: "录用", value: `${k.hired}`, sub: "最终录用", highlight: k.hired > 0, onClick: go("candidates", "hired") },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
        {cards.map((c) => (
          <Card
            key={c.label}
            className={cn(
              "bg-white text-left",
              c.highlight && "border-green-300 ring-1 ring-green-300",
              c.onClick && "cursor-pointer transition-colors hover:border-blue-300 hover:shadow-sm"
            )}
            onClick={c.onClick}
          >
            <CardContent className="py-4 px-4">
              <div className="text-muted-foreground text-xs text-gray-400">{c.label}</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-gray-800">{c.value}</div>
              <div className="mt-0.5 text-xs text-gray-400">{c.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {positions.length === 0 && candidates.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center">
          <ShellHint />
          <Button onClick={onNewPosition}>+ 新建岗位</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="bg-white">
            <CardContent className="py-4">
              <div className="mb-3 text-sm font-medium text-gray-700">近期面试与待办</div>
              {upcoming.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-300">暂无待办</p>
              ) : (
                <div className="divide-y">
                  {upcoming.map((r) => (
                    <div
                      key={r.candidate.id}
                      className="flex cursor-pointer items-center gap-3 py-2 text-sm rounded hover:bg-gray-50"
                      onClick={() => setPanelId(r.candidate.id)}
                    >
                      <span className="font-medium text-gray-800">{r.candidate.name}</span>
                      <span className="text-gray-500">{r.position?.title || "未知岗位"}</span>
                      <span className="text-gray-500">{r.stage?.name}</span>
                      {r.note && <span className="truncate text-xs text-gray-400">{r.note}</span>}
                      <span className="ml-auto flex items-center gap-2">
                        <StatusBadge status={r.status} />
                        <span
                          className={cn(
                            "font-mono text-xs tabular-nums",
                            r.at && r.at < today ? "text-red-500" : "text-gray-400"
                          )}
                        >
                          {r.at || "未定"}
                          {r.at && r.at < today && "（已过期）"}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="py-4">
              <div className="mb-3 text-sm font-medium text-gray-700">
                风险提示（待安排满 {settings.todoAlertWorkdays} 个工作日，周六日不计）
              </div>
              {overdue.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-300">没有超期未安排的候选人</p>
              ) : (
                <div className="divide-y">
                  {overdue.map((r) => (
                    <div
                      key={r.candidate.id}
                      className="flex cursor-pointer items-center gap-3 py-2 text-sm rounded hover:bg-gray-50"
                      onClick={() => setPanelId(r.candidate.id)}
                    >
                      <span className="font-medium text-gray-800">{r.candidate.name}</span>
                      <span className="text-gray-500">{r.position?.title || "未知岗位"}</span>
                      <span className="text-gray-500">{r.stage?.name}</span>
                      <span className="ml-auto font-mono text-sm text-gray-500 tabular-nums">待安排 {r.days} 天</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 候选人编辑抽屉（右侧）：与候选人页共用同一面板与数据，修改即全局生效 */}
      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={() => setConfirmDelete(null)}
        title={`确定删除候选人「${confirmDelete?.name}」？`}
        description={`该候选人（${posMap.get(confirmDelete?.positionId)?.title || "未知岗位"}）的全部环节记录与结论原因会一起删除，不可恢复。`}
        confirmLabel="删除"
        destructive
        onConfirm={handleDelete}
      />
      <CandidatePanel
        open={!!panelCandidate}
        onOpenChange={(o) => { if (!o) setPanelId(null); }}
        candidate={panelCandidate}
        position={panelCandidate ? posMap.get(panelCandidate.positionId) : null}
        flow={panelFlow}
        onSetStage={(key, status) => panelCandidate && setStage(panelCandidate.id, key, status)}
        onRollback={() => panelCandidate && rollbackStage(panelCandidate.id)}
        onUpdateMeta={(key, meta) => panelCandidate && updateStageMeta(panelCandidate.id, key, meta)}
        onSetReason={(text) => panelCandidate && setReason(panelCandidate.id, text)}
        onSetFlow={(cId, stages) => setCandidateFlow(cId, stages)}
        onSetDecision={(decision) => panelCandidate && setDecision(panelCandidate.id, decision)}
        onDelete={() => setConfirmDelete(panelCandidate)}
        onEditProfile={() => onEditCandidate && onEditCandidate(panelCandidate)}
      />
    </div>
  );
}

function ShellHint() {
  return (
    <div className="mb-4">
      <div className="text-gray-600">还没有岗位，先建一个岗位画像</div>
      <div className="text-xs text-gray-400">建议先录岗位，再录候选人并推进面试环节</div>
    </div>
  );
}
