
// 页签三：候选人（筛选 + 表格/看板/日程三视图，规格包 02 §3）
// v2：阶段筛选/看板列按环节类型；各候选人的阶段推进按其岗位配置的面试流程

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, LayoutGrid, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/recruit/ConfirmDialog";
import { DeptFilter, makeDeptMatcher } from "@/components/recruit/DeptFilter";
import { Pager } from "@/components/recruit/Pager";
import { StatusBadge, VerdictBadge } from "@/components/recruit/StatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CandidatePanel } from "@/components/recruit/CandidatePanel";
import { useRecruit } from "@/contexts/RecruitContext";
import { supabase } from "@/integrations/supabase/client";
import { STAGE_TYPE_LABEL } from "@/lib/recruit/constants";
import { analyze, flowOf, isFlowCustomized, progressInfo, statusKeyOf, todayStr } from "@/lib/recruit/derive";
import { FUNNEL_TYPES } from "@/lib/recruit/stats";
import { compareCandidates } from "@/lib/recruit/sort";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20; // 表格视图每页条数（看板/日程不分页）

const STATUS_FILTERS = [
  { value: "all", label: "全部" },
  { value: "todo", label: "待安排" },
  { value: "doing", label: "进行中" },
  { value: "fail", label: "已淘汰" },
  { value: "pending", label: "待决策" },
  { value: "hired", label: "录用" },
];

export function CandidatesTab({
  searchQuery,
  onNewCandidate,
  onOpenPanel,
  onEditCandidate,
  panelCandidateId,
  statusPreset, // { value, seq }：总览卡片跳转带出的状态筛选
  onOpenNote,
}) {
  const { positions, candidates, settings, deleteCandidate, setStage, rollbackStage, updateStageMeta, setReason, setCandidateFlow, setDecision } = useRecruit();
  const today = todayStr();
  const posMap = useMemo(() => new Map(positions.map((p) => [p.id, p])), [positions]);
  const flows = useMemo(() => new Map(positions.map((p) => [p.id, flowOf(p)])), [positions]);
  const flowOfC = useCallback(
    (c) => (Array.isArray(c.stages) && c.stages.length ? c.stages : flows.get(c.positionId) || []),
    [flows]
  );

  const [stageType, setStageType] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState("table"); // table | board | schedule
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deptSel, setDeptSel] = useState([]);
  const [page, setPage] = useState(1);
  const [referencedNotes, setReferencedNotes] = useState([]);

  const matchesDept = useMemo(() => makeDeptMatcher(deptSel), [deptSel]);

  // 总览卡片跳转时预设状态筛选（seq 递增保证重复点击同一卡片也能刷新）
  useEffect(() => {
    if (statusPreset?.value) setStatusFilter(statusPreset.value);
  }, [statusPreset]);

  const filtered = useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    return candidates.filter((c) => {
      if (!matchesDept(posMap.get(c.positionId)?.dept)) return false;
      const flow = flowOfC(c);
      const a = analyze(c, flow);
      if (stageType !== "all" && a.stage?.type !== stageType) return false;
      if (statusFilter !== "all" && statusKeyOf(c, flow) !== statusFilter) return false;
      if (q) {
        const p = posMap.get(c.positionId);
        const hay = [c.name, p?.title, c.reason]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((left, right) => compareCandidates(left, right, flowOfC));
  }, [candidates, positions, stageType, statusFilter, searchQuery, posMap, matchesDept, flowOfC]);

  // 筛选或视图变化时回到第一页（“共 X 人”仍按全量筛选结果计）
  useEffect(() => {
    setPage(1);
  }, [stageType, statusFilter, searchQuery, deptSel, view]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    await deleteCandidate(confirmDelete.id);
    if (panelCandidateId === confirmDelete.id) onOpenPanel(null);
    setConfirmDelete(null);
  };

  const panelCandidate = candidates.find((c) => c.id === panelCandidateId) || null;

  useEffect(() => {
    if (!panelCandidateId) { setReferencedNotes([]); return; }
    let active = true;
    supabase.from("recruit_notes").select("id, title, updated_at, meta").order("updated_at", { ascending: false }).then(({ data, error }) => {
      if (!active || error) return;
      setReferencedNotes((data || []).filter((note) => Array.isArray(note.meta?.candidate_ids) && note.meta.candidate_ids.map(Number).includes(Number(panelCandidateId))));
    });
    return () => { active = false; };
  }, [panelCandidateId]);

  return (
    <div>
      {/* 筛选栏 */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DeptFilter
          departments={settings.departments || []}
          selected={deptSel}
          onChange={setDeptSel}
        />
        <Select value={stageType} onValueChange={setStageType}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="环节" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部环节</SelectItem>
            {FUNNEL_TYPES.map((t) => (
              <SelectItem key={t} value={t}>{STAGE_TYPE_LABEL[t]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-32">
            <SelectValue placeholder="状态" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-1">
          <Button
            size="sm"
            variant={view === "table" ? "default" : "outline"}
            className="h-8"
            onClick={() => setView("table")}
          >
            <Table2 size={14} className="mr-1" /> 表格
          </Button>
          <Button
            size="sm"
            variant={view === "board" ? "default" : "outline"}
            className="h-8"
            onClick={() => setView("board")}
          >
            <LayoutGrid size={14} className="mr-1" /> 看板
          </Button>
          <Button
            size="sm"
            variant={view === "schedule" ? "default" : "outline"}
            className="h-8"
            onClick={() => setView("schedule")}
          >
            <CalendarDays size={14} className="mr-1" /> 日程
          </Button>
          <span className="ml-2 text-sm text-gray-400">共 {filtered.length} 人</span>
        </div>
      </div>

      {candidates.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center">
          <p className="mb-3 text-gray-600">还没有候选人{searchQuery ? "或不匹配搜索条件" : ""}</p>
          <Button onClick={onNewCandidate}>+ 新建候选人</Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center text-gray-400">没有匹配的候选人</div>
      ) : view === "table" ? (
        <>
          <TableView
            filtered={paged}
            flowOfC={flowOfC}
            posMap={posMap}
            onOpenPanel={onOpenPanel}
            onDelete={setConfirmDelete}
          />
          <Pager
            page={safePage}
            pageCount={pageCount}
            total={filtered.length}
            pageSize={PAGE_SIZE}
            onPage={setPage}
            className="mt-3"
          />
        </>
      ) : view === "board" ? (
        <BoardView
          filtered={filtered}
          positionId="all"
          positions={positions}
          flows={flows}
          flowOfC={flowOfC}
          posMap={posMap}
          onOpenPanel={onOpenPanel}
        />
      ) : (
        <ScheduleView
          filtered={filtered}
          flowOfC={flowOfC}
          posMap={posMap}
          today={today}
          onOpenPanel={onOpenPanel}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={() => setConfirmDelete(null)}
        title={`确定删除候选人「${confirmDelete?.name}」？`}
        description={`该候选人（${posMap.get(confirmDelete?.positionId)?.title || "未知岗位"}）的全部环节记录与结论原因会一起删除，不可恢复。`}
        confirmLabel="删除"
        destructive
        onConfirm={handleDelete}
      />

      {/* 候选人面板（右侧抽屉）：看资料 + 改阶段 + 删除 */}
      <CandidatePanel
        open={!!panelCandidate}
        onOpenChange={(o) => { if (!o) onOpenPanel(null); }}
        candidate={panelCandidate}
        position={panelCandidate ? posMap.get(panelCandidate.positionId) : null}
        flow={panelCandidate ? flowOfC(panelCandidate) : []}
        onSetStage={(key, status) => panelCandidate && setStage(panelCandidate.id, key, status)}
        onRollback={() => panelCandidate && rollbackStage(panelCandidate.id)}
        onUpdateMeta={(key, meta) => panelCandidate && updateStageMeta(panelCandidate.id, key, meta)}
        onSetReason={(text) => panelCandidate && setReason(panelCandidate.id, text)}
        onSetFlow={(cId, stages) => setCandidateFlow(cId, stages)}
        onSetDecision={(decision) => panelCandidate && setDecision(panelCandidate.id, decision)}
        onDelete={() => setConfirmDelete(panelCandidate)}
        onEditProfile={() => onEditCandidate(panelCandidate)}
        referencedNotes={referencedNotes}
        onOpenNote={onOpenNote}
      />
    </div>
  );
}

/* —— 视图 A：表格（默认，只读） —— */
function TableView({ filtered, flowOfC, posMap, onOpenPanel, onDelete }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>姓名</TableHead>
            <TableHead>应聘岗位</TableHead>
            <TableHead>当前环节</TableHead>
            <TableHead className="w-28">进度</TableHead>
            <TableHead>结论</TableHead>
            <TableHead>结论原因</TableHead>
            <TableHead>进展</TableHead>
            <TableHead className="w-20">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((c) => {
            const flow = flowOfC(c);
            const a = analyze(c, flow);
            const p = posMap.get(c.positionId);
            const prog = progressInfo(c, flow);
            return (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => onOpenPanel(c.id)}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-800">{c.name}</span>
                    {isFlowCustomized(c, posMap.get(c.positionId)) && (
                      <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[11px] text-purple-600" title="该候选人的面试流程与岗位当前配置不同">自定义流程</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-gray-600">{p?.title || "未知岗位"}</div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-600">{a.stage?.name || "—"}</span>
                    <StatusBadge status={a.status} />
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1.5">
                    {flow.map((s, i) => {
                      const st = c.stageStatus?.[s.key]?.status;
                      return (
                        <span
                          key={s.key}
                          title={s.name}
                          className={cn(
                            "h-2.5 w-2.5 rounded-full",
                            st === "pass" || st === "skip"
                              ? "bg-green-500"
                              : st === "fail"
                                ? "bg-red-400"
                                : i === a.index
                                  ? "border-2 border-blue-500 bg-white"
                                  : "bg-gray-200"
                          )}
                        />
                      );
                    })}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1.5">
                    <VerdictBadge verdict={a.verdict} decision={c.decision} />
                    {a.verdict === "pass" && (
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[11px]",
                          c.decision === "hired"
                            ? "bg-green-100 text-green-700"
                            : c.decision === "rejected"
                              ? "bg-gray-200 text-gray-600"
                              : "bg-amber-100 text-amber-700"
                        )}
                      >
                        {c.decision === "hired" ? "录用" : c.decision === "rejected" ? "未录用" : "待决策"}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="max-w-40 truncate text-xs text-gray-500">{c.reason || "—"}</TableCell>
                <TableCell className="text-xs text-gray-500">{prog?.text || "—"}</TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-red-200 text-xs text-red-600 hover:bg-red-50"
                    onClick={() => onDelete(c)}
                  >
                    删除
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/* —— 视图 B：看板 —— */
function BoardView({ filtered, positionId, positions, flows, flowOfC, posMap, onOpenPanel }) {
  // 选定岗位：列 = 该岗位流程；全部岗位：列 = 环节类型（加签聚合）
  const columns =
    positionId !== "all"
      ? (flows.get(Number(positionId)) || []).map((s) => ({ key: s.key, name: s.name, type: s.type }))
      : FUNNEL_TYPES.map((t) => ({ key: t, name: STAGE_TYPE_LABEL[t], type: t }));

  const cardsByCol = new Map(columns.map((c) => [c.key, []]));
  for (const c of filtered) {
    const flow = flowOfC(c);
    if (statusKeyOf(c, flow) === "fail") continue;
    const a = analyze(c, flow);
    if (!a.stage) continue;
    const colKey = positionId !== "all" ? a.stage.key : a.stage.type;
    const bucket = cardsByCol.get(colKey);
    if (bucket) bucket.push({ candidate: c, a });
  }

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max gap-3">
        {columns.map((col) => {
          const cards = cardsByCol.get(col.key) || [];
          return (
            <div key={col.key} className="w-60 shrink-0">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-600">
                <span>{col.name}</span>
                <span className="font-mono rounded bg-gray-100 px-1.5 text-xs tabular-nums text-gray-500">{cards.length}</span>
              </div>
              <div className="flex flex-col gap-2 rounded-lg bg-gray-50/80 p-2 min-h-24">
                {cards.length === 0 && (
                  <p className="py-3 text-center text-xs text-gray-300">暂无候选人</p>
                )}
                {cards.map(({ candidate: c, a }) => (
                  <div
                    key={c.id}
                    className="cursor-pointer rounded-md border border-gray-100 bg-white px-3 py-2 shadow-sm hover:border-blue-200"
                    onClick={() => onOpenPanel(c.id)}
                  >
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-gray-800">{c.name}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="mt-1 truncate text-xs text-gray-400">
                      {posMap.get(c.positionId)?.title || "未知岗位"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* —— 视图 C：日程（今天及之后，按日期分组） —— */
function ScheduleView({ filtered, flowOfC, posMap, today, onOpenPanel }) {
  const rows = [];
  for (const c of filtered) {
    const flow = flowOfC(c);
    const a = analyze(c, flow);
    if (a.verdict !== "doing") continue;
    for (const s of flow) {
      const e = c.stageStatus?.[s.key];
      if (!e?.at || e.status !== "doing" || e.at < today) continue;
      rows.push({ candidate: c, stage: s, at: e.at });
    }
  }
  rows.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
  const byDate = [];
  for (const r of rows) {
    const last = byDate[byDate.length - 1];
    if (last && last.date === r.at) last.items.push(r);
    else byDate.push({ date: r.at, items: [r] });
  }

  if (byDate.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-14 text-center text-sm text-gray-400">
        今天起没有安排日期的进行中环节
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {byDate.map((d) => (
        <div key={d.date}>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-600">
            <span className={cn("font-mono tabular-nums", d.date === today && "text-blue-600")}>{d.date}</span>
            {d.date === today && (
              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-600">今天</span>
            )}
          </div>
          <div className="divide-y rounded-lg border bg-white">
            {d.items.map((r) => (
              <div
                key={`${r.candidate.id}-${r.stage.key}`}
                className="flex cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50"
                onClick={() => onOpenPanel(r.candidate.id)}
              >
                <span className="font-medium text-gray-800">{r.candidate.name}</span>
                <span className="text-gray-500">{posMap.get(r.candidate.positionId)?.title || "未知岗位"}</span>
                <span className="text-gray-500">{r.stage.name}</span>
                <span className="ml-auto text-xs text-gray-400">{r.stage.interviewer || ""}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
