
// 页签二：岗位（表格 + 展开画像 + 各阶段人数，规格包 02 §2）

import { Fragment, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/recruit/ConfirmDialog";
import { DeptFilter, makeDeptMatcher } from "@/components/recruit/DeptFilter";
import { Pager } from "@/components/recruit/Pager";
import { PosStatusBadge, PriorityBadge } from "@/components/recruit/StatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRecruit } from "@/contexts/RecruitContext";
import { analyze, flowOf } from "@/lib/recruit/derive";
import { POS_STATUS_LABEL } from "@/lib/recruit/constants";
import { stageCounts } from "@/lib/recruit/stats";
import { comparePositions } from "@/lib/recruit/sort";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

export function PositionsTab({ onNewPosition, onEditPosition }) {
  const { positions, candidates, deletePosition, settings } = useRecruit();
  const [expanded, setExpanded] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deptSel, setDeptSel] = useState([]);
  const [posStatus, setPosStatus] = useState("all"); // all / open / paused / closed
  const [page, setPage] = useState(1);
  const counts = stageCounts(positions, candidates);

  const matchesDept = useMemo(() => makeDeptMatcher(deptSel), [deptSel]);
  const filtered = useMemo(
    () => positions.filter((p) => matchesDept(p.dept) && (posStatus === "all" || p.status === posStatus)).sort(comparePositions),
    [positions, matchesDept, posStatus]
  );
  useEffect(() => setPage(1), [deptSel, posStatus]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    await deletePosition(confirmDelete.id);
    if (expanded === confirmDelete.id) setExpanded(null);
    setConfirmDelete(null);
  };

  return (
    <div>
      {positions.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center">
          <p className="mb-3 text-gray-600">还没有岗位，先建一个岗位画像</p>
          <Button onClick={onNewPosition}>+ 新建岗位</Button>
        </div>
      ) : (
        <>
        {/* 筛选栏常驻：即使筛选后无岗位，也要能改回筛选条件 */}
        <div className="mb-3 flex items-center gap-2">
          <DeptFilter
            departments={settings.departments || []}
            selected={deptSel}
            onChange={setDeptSel}
          />
          <Select value={posStatus} onValueChange={setPosStatus}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="岗位状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              {Object.entries(POS_STATUS_LABEL).map(([v, label]) => (
                <SelectItem key={v} value={v}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-gray-400">共 {filtered.length} 个岗位</span>
        </div>
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed py-14 text-center text-sm text-gray-400">
            所选部门下暂无岗位
          </div>
        ) : (
        <>
        <div className="overflow-x-auto rounded-lg border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>岗位 / 部门 / 城市 / 职级</TableHead>
                <TableHead className="w-16">优先级</TableHead>
                <TableHead className="w-16">状态</TableHead>
                <TableHead className="w-16 text-right">在跟</TableHead>
                <TableHead>各阶段人数</TableHead>
                <TableHead className="w-20">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((p) => {
                const flow = flowOf(p);
                const cs = candidates.filter((c) => c.positionId === p.id);
                const unfinished = cs.filter((c) => analyze(c, flow).verdict === "doing").length;
                const arr = counts.get(p.id) || flow.map(() => 0);
                const isOpen = expanded === p.id;
                return (
                  <Fragment key={p.id}>
                    <TableRow className="cursor-pointer" onClick={() => setExpanded(isOpen ? null : p.id)}>
                      <TableCell className="text-gray-400">
                        {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-gray-800">{p.title}</div>
                        <div className="text-xs text-gray-400">{[p.dept, (p.cities || []).join("、") || p.city, p.level].filter(Boolean).join(" · ") || "—"}</div>
                      </TableCell>
                      <TableCell><PriorityBadge priority={p.priority} /></TableCell>
                      <TableCell><PosStatusBadge status={p.status} /></TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{unfinished}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-x-2 text-xs">
                          {flow.map((s, i) => (
                            <span key={s.key} className={cn(arr[i] > 0 ? "text-gray-600" : "text-gray-300")}>
                              {s.name} {arr[i]}
                              {i < flow.length - 1 && <span className="text-gray-300"> · </span>}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex flex-col gap-1">
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onEditPosition(p)}>
                            编辑
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 border-red-200 text-xs text-red-600 hover:bg-red-50"
                            onClick={() => setConfirmDelete(p)}
                          >
                            删除
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow key={`${p.id}-detail`}>
                        <TableCell colSpan={7} className="bg-gray-50/60 px-6 py-4">
                          <div className="mb-3 text-xs text-gray-500">
                            <span className="font-medium text-gray-600">面试流程：</span>
                            {flow.map((s, i) => (
                              <span key={s.key}>
                                {s.name}{s.interviewer ? `（${s.interviewer}）` : ""}
                                {i < flow.length - 1 && " → "}
                              </span>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <JdBlock title="职责" text={p.jd?.duties} />
                            <JdBlock title="硬性要求" text={p.jd?.mustHave} />
                            <JdBlock title="加分项" text={p.jd?.niceToHave} />
                          </div>
                          {p.note && (
                            <p className="mt-3 text-xs text-gray-400">备注：{p.note}</p>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <Pager
          page={safePage}
          pageCount={pageCount}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onPage={setPage}
          className="mt-3"
        />
        </>
        )}
        </>
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={() => setConfirmDelete(null)}
        title={`确定删除岗位「${confirmDelete?.title}」？`}
        description={
          confirmDelete
            ? `该岗位下 ${candidates.filter((c) => c.positionId === confirmDelete.id).length} 位候选人的记录会一并删除，不可恢复。`
            : ""
        }
        confirmLabel="删除"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}

function JdBlock({ title, text }) {
  return (
    <div>
      <div className="text-xs font-medium text-gray-400">{title}</div>
      <p className="mt-1 whitespace-pre-wrap rounded border border-gray-100 bg-white px-3 py-2 text-sm text-gray-600">
        {text || "—"}
      </p>
    </div>
  );
}
