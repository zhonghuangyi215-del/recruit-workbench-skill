
// 页签四：分析 —— 各岗位招聘漏斗卡片（人数 + 转化率一览）

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { DeptFilter, makeDeptMatcher } from "@/components/recruit/DeptFilter";
import { Pager } from "@/components/recruit/Pager";
import { useRecruit } from "@/contexts/RecruitContext";
import { POS_STATUS_LABEL } from "@/lib/recruit/constants";
import { positionFunnels } from "@/lib/recruit/stats";
import { comparePositions } from "@/lib/recruit/sort";
import { cn } from "@/lib/utils";

function pct(num, den) {
  if (!den) return "—";
  return `${Math.round((num / den) * 100)}%`;
}

function funnelPct(num, den) {
  if (!den) return null;
  return Math.round((num / den) * 100);
}

/* 漏斗条：总数为背景刻度，蓝条 = 进入数（初试/复试的通过数以数字展示，不进进度条） */
function FunnelBar({ total, entered }) {
  const blueW = funnelPct(entered, total);
  return (
    <div className="mt-1.5 h-2.5 w-full rounded-full bg-gray-100">
      {blueW != null && blueW > 0 && (
        <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, blueW)}%` }} />
      )}
    </div>
  );
}

function FunnelRow({ label, value, sub, total, entered, highlight }) {
  return (
    <div>
      <div className="flex items-baseline gap-2 text-sm">
        <span className="text-gray-500">{label}</span>
        <span className={cn("ml-auto font-mono tabular-nums", highlight ? "text-lg font-bold text-green-700" : "text-gray-700")}>
          {value}
        </span>
        {sub && <span className="w-24 text-right font-mono text-xs tabular-nums text-gray-400">{sub}</span>}
      </div>
      <FunnelBar total={total} entered={entered} />
    </div>
  );
}

function RateCell({ label, value }) {
  return (
    <div className="rounded-lg bg-gray-50 px-2 py-1.5 text-center">
      <div className="font-mono text-sm font-bold tabular-nums text-gray-800">{value}</div>
      <div className="mt-0.5 text-[11px] text-gray-400">{label}</div>
    </div>
  );
}

const PER_PAGE = 2; // 不同断点每行列数不同，这里只控制“行数/页”

function useGridCols() {
  // 响应式每行列数：>=1280 三列，>=1024 两列，其余单列
  const getCols = () =>
    typeof window === "undefined" ? 3 : window.innerWidth >= 1280 ? 3 : window.innerWidth >= 1024 ? 2 : 1;
  const [cols, setCols] = useState(getCols);
  useEffect(() => {
    const onChange = () => setCols(getCols());
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
  }, []);
  return cols;
}

export function AnalysisTab() {
  const { positions, candidates, settings } = useRecruit();
  const [deptSel, setDeptSel] = useState([]);
  const [page, setPage] = useState(1);
  const cols = useGridCols(); // 每行列数
  const matchesDept = useMemo(() => makeDeptMatcher(deptSel), [deptSel]);

  const visiblePositions = useMemo(
    () => positions.filter((p) => matchesDept(p.dept)).sort(comparePositions),
    [positions, matchesDept]
  );
  const funnels = useMemo(
    () => positionFunnels(visiblePositions, candidates),
    [visiblePositions, candidates]
  );

  // 每页固定两行卡片，窗口宽度变化可能摊过页边界，调整列数/筛选时均回到第一页
  const pageSize = PER_PAGE * cols;
  const pageCount = Math.max(1, Math.ceil(funnels.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = funnels.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [deptSel, cols]);

  if (positions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-14 text-center text-sm text-gray-400">
        还没有岗位，先到「岗位」页新建
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DeptFilter
          departments={settings.departments || []}
          selected={deptSel}
          onChange={setDeptSel}
        />
        <span className="text-sm text-gray-400">共 {funnels.length} 个岗位</span>
      </div>
      {funnels.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center text-gray-400">所选部门下暂无岗位</div>
      ) : (
      <>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 lg:grid-cols-2">
        {paged.map((f) => (
        <Card key={f.position.id} className="bg-white">
          <CardContent className="py-4">
            {/* 头部 */}
            <div className="mb-1 flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-gray-800">{f.position.title}</span>
              <span
                className={cn(
                  "ml-auto shrink-0 rounded px-1.5 py-0.5 text-[11px]",
                  f.position.status === "open" 
                    ? "bg-green-100 text-green-700"
                    : f.position.status === "paused"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-gray-200 text-gray-500"
                )}
              >
                {POS_STATUS_LABEL[f.position.status] || f.position.status}
              </span>
            </div>
            <p className="mb-3 truncate text-xs text-gray-400">
              {[f.position.dept, (f.position.cities || []).join("、") || f.position.city, f.position.level]
                .filter(Boolean)
                .join(" · ") || "—"}
            </p>

            {/* 漏斗行 */}
            <div className="space-y-3">
              <FunnelRow
                label="全部候选人"
                value={f.total}
                total={f.total}
                entered={f.total}
              />
              <FunnelRow
                label="业务初试（即进入面试）"
                value={f.biz1In}
                sub={`通过 ${f.biz1Pass}`}
                total={f.total}
                entered={f.biz1In}
              />
              <FunnelRow
                label="业务复试"
                value={f.biz2In}
                sub={`通过 ${f.biz2Pass}`}
                total={f.total}
                entered={f.biz2In}
              />
              <FunnelRow
                label="最终面试通过（待决策）"
                value={f.finalPass}
                total={f.total}
                entered={f.finalPass}
                highlight
              />
            </div>

            {/* 转化率 */}
            <div className="mt-4 grid grid-cols-4 gap-2">
              <RateCell label="进面转化率" value={pct(f.biz1In, f.total)} />
              <RateCell label="初试转化率" value={pct(f.biz2In, f.biz1In)} />
              <RateCell label="复试转化率" value={pct(f.finalPass, f.biz2In)} />
              <RateCell label="岗位转化率" value={pct(f.finalPass, f.total)} />
            </div>
            <p className="mt-2 text-[11px] leading-4 text-gray-300">
              进入面试即进入业务初试（流程前段为初筛/电筛）；进面转化 = 进入初试 / 全部候选人；初试转化 = 进入复试 / 进入初试；复试转化 = 最终通过 / 进入复试；岗位转化 = 最终通过 / 全部候选人
            </p>
          </CardContent>
        </Card>
        ))}
      </div>
      <Pager
        page={safePage}
        pageCount={pageCount}
        total={funnels.length}
        pageSize={pageSize}
        onPage={setPage}
        className="mt-3"
      />
      </>
      )}
    </div>
  );
}
