
// 按部门多选筛选（一级部门 = 含其下属二级部门的岗位；也可单选某个二级部门精细筛选）

import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** 生成部门匹配器：选中一级部门时匹配该一级及其全部二级；也可以精确选中某个二级 */
export function makeDeptMatcher(selected) {
  const set = new Set(selected || []);
  return (dept) => {
    if (set.size === 0) return true;
    if (!dept) return false;
    if (set.has(dept)) return true;
    return set.has(dept.split("/")[0]);
  };
}

export function DeptFilter({ departments = [], selected, onChange, disabled }) {
  const toggle = (name) => {
    onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name]);
  };

  const label =
    selected.length === 0 ? "全部部门" : selected.length === 1 ? selected[0] : `部门 × ${selected.length}`;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9" disabled={disabled}>
          {label}
          <ChevronDown size={14} className="ml-1 text-gray-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <div className="max-h-80 overflow-y-auto">
          {departments.length === 0 && (
            <p className="px-2 py-4 text-center text-xs text-gray-400">
              部门字典为空，可到「数据」页维护部门
            </p>
          )}
          {departments.map((d) => (
            <div key={d.name}>
              <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50">
                <Checkbox checked={selected.includes(d.name)} onCheckedChange={() => toggle(d.name)} />
                <span className="font-medium text-gray-700">{d.name}</span>
              </label>
              {(d.children || []).map((c) => (
                <label
                  key={c.name}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 pl-7 text-sm hover:bg-gray-50"
                >
                  <Checkbox
                    checked={selected.includes(`${d.name}/${c.name}`)}
                    onCheckedChange={() => toggle(`${d.name}/${c.name}`)}
                  />
                  <span className="text-gray-600">{c.name}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
        {selected.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 w-full text-xs text-gray-500"
            onClick={() => onChange([])}
          >
            清空部门筛选
          </Button>
        )}
        <p className="px-1 pt-1 text-[11px] text-gray-300">勾选一级部门会包含其全部二级部门的岗位</p>
      </PopoverContent>
    </Popover>
  );
}
