
// 简洁翻页条：上一页 / 页码 / 下一页（只有一页时不显示）

import { Button } from "@/components/ui/button";

export function Pager({ page, pageCount, total, pageSize, onPage, className }) {
  if (pageCount <= 1) return null;
  return (
    <div className={"flex items-center justify-end gap-2 " + (className || "")}>
      <span className="text-xs text-gray-400">
        共 {total} 条 · 每页 {pageSize} · 第 {page}/{pageCount} 页
      </span>
      <Button variant="outline" size="sm" className="h-8" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        上一页
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="h-8"
        disabled={page >= pageCount}
        onClick={() => onPage(page + 1)}
      >
        下一页
      </Button>
    </div>
  );
}
