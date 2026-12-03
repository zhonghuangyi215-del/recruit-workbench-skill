
// 状态徽标：环节状态 / 未进行 / 结论 / 岗位状态 / 优先级

import { POS_STATUS_LABEL, PRIORITY_CLS, STATUS_CLS, STATUS_LABEL, VERDICT_CLS, VERDICT_LABEL } from "@/lib/recruit/constants";
import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }) {
  const isNone = !status;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-xs whitespace-nowrap",
        isNone ? STATUS_CLS.none : STATUS_CLS[status] || STATUS_CLS.none,
        className
      )}
    >
      {isNone ? "未进行" : STATUS_LABEL[status] || status}
    </span>
  );
}

export function VerdictBadge({ verdict, decision, className }) {
  if (!verdict) return null;
  if (verdict === "pass") {
    // 全流程通过后按最终决策细分显示：录用 / 已淘汰（未录用） / 待决策
    if (decision === "hired") {
      return (
        <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-xs whitespace-nowrap", "bg-green-50 text-green-700 border-green-300", className)}>
          录用
        </span>
      );
    }
    if (decision === "rejected") {
      return (
        <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-xs whitespace-nowrap", VERDICT_CLS.fail, className)}>
          已淘汰
        </span>
      );
    }
    return (
      <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-xs whitespace-nowrap", VERDICT_CLS.pass, className)}>
        待决策
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-xs whitespace-nowrap",
        VERDICT_CLS[verdict],
        className
      )}
    >
      {VERDICT_LABEL[verdict]}
    </span>
  );
}

export function PosStatusBadge({ status, className }) {
  const cls =
    status === "open"
      ? "bg-green-50 text-green-700 border-green-200"
      : status === "paused"
        ? "bg-amber-50 text-amber-600 border-amber-200"
        : "bg-gray-100 text-gray-500 border-gray-200";
  return (
    <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-xs whitespace-nowrap", cls, className)}>
      {POS_STATUS_LABEL[status] || status}
    </span>
  );
}

export function PriorityBadge({ priority, className }) {
  if (!priority) return <span className="text-xs text-gray-300">—</span>;
  return (
    <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-xs", PRIORITY_CLS[priority], className)}>
      {priority}
    </span>
  );
}
