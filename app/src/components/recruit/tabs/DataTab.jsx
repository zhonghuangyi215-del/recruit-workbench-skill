
// 页签五：数据（字典维护：部门/城市；导出/导入/自检/清空）

import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/recruit/ConfirmDialog";
import { useRecruit } from "@/contexts/RecruitContext";
import { DEPT_STAGE_TYPES, STAGE_TYPE_LABEL } from "@/lib/recruit/constants";
import { datePart } from "@/lib/recruit/derive";
import { buildCandidateCsv, buildPositionCsv, downloadFile } from "@/lib/recruit/csv";
import { selfCheck } from "@/lib/recruit/validate";
import { cn } from "@/lib/utils";

export function DataTab() {
  const { loading, loadError, positions, candidates, settings, refresh, importData, clearAllData, updateSettings } = useRecruit();
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [importIssues, setImportIssues] = useState(null);
  const [checkResult, setCheckResult] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const today = datePart(new Date().toISOString());

  /** 导出为规格包 DB 结构（与原型 HTML 互通） */
  const buildExportJson = () => {
    const posIds = new Map(positions.map((p, i) => [p.id, `pos-${i + 1}`]));
    return {
      schema: 1,
      updatedAt: new Date().toISOString(),
      settings: {
        todoAlertWorkdays: settings.todoAlertWorkdays,
        reasonGroups: settings.reasonGroups,
        departments: (settings.departments || []).length ? settings.departments : undefined,
        cities: (settings.cities || []).length ? settings.cities : undefined,
      },
      positions: positions.map((p, i) => ({
        id: `pos-${i + 1}`,
        title: p.title,
        dept: p.dept,
        cities: (p.cities || []).length ? p.cities : undefined,
        level: p.level,
        priority: p.priority || undefined,
        status: p.status,
        note: p.note || undefined,
        jd: p.jd,
        stages: (p.stages || []).length ? p.stages : undefined,
      })),
      candidates: candidates.map((c, i) => ({
        id: `cand-${i + 1}`,
        name: c.name,
        positionId: posIds.get(c.positionId) || `pos-1`,
        phone: c.phone || undefined,
        email: c.email || undefined,
        resumes: (c.resumes || []).length ? c.resumes : undefined,
        stages: (c.stages || []).length ? c.stages : undefined,
        decision: c.decision || undefined,
        stageStatus: c.stageStatus,
        reason: c.reason || "",
        note: c.note || undefined,
        createdAt: c.createdAt || undefined,
        updatedAt: c.updatedAt || undefined,
      })),
    };
  };

  const handleExportJson = () => {
    downloadFile(`recruit-data-${today}.json`, JSON.stringify(buildExportJson(), null, 2), "application/json");
    toast.success("已导出 JSON");
  };

  const handleExportCandidateCsv = () => {
    downloadFile(`recruit-candidates-${today}.csv`, buildCandidateCsv(positions, candidates));
    toast.success("已导出候选人 CSV（UTF-8 BOM）");
  };

  const handleExportPositionCsv = () => {
    downloadFile(`recruit-positions-${today}.csv`, buildPositionCsv(positions, candidates));
    toast.success("已导出岗位 CSV");
  };

  const handleFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const result = await importData(text);
      if (result.ok) {
        setImportIssues(null);
        toast.success("导入成功，已覆盖云端数据");
      } else {
        setImportIssues(result.issues);
        toast.error(`导入失败：${result.issues.length} 个问题，未覆盖现有数据`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSelfCheck = () => {
    const issues = selfCheck(positions, candidates, settings);
    setCheckResult(issues);
  };

  const handleClear = async () => {
    setBusy(true);
    const ok = await clearAllData();
    setBusy(false);
    if (ok) toast.success("已清空所有数据");
  };

  return (
    <div className="max-w-4xl space-y-4">
      {/* —— 字典：部门 —— */}
      <DepartmentDict departments={settings.departments || []} positions={positions} onChange={(departments) => updateSettings({ departments })} />

      {/* —— 字典：城市 —— */}
      <CityDict cities={settings.cities || []} positions={positions} onChange={(cities) => updateSettings({ cities })} />

      <Card className="bg-white">
        <CardContent className="space-y-4 py-4">
          <p className="text-sm text-gray-500">
            数据自动保存到云端数据库，所有登录用户看到的是同一份数据。建议每周导出一次 JSON 留作离线备份。
          </p>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleExportJson}>导出 JSON</Button>
            <Button variant="outline" onClick={handleExportCandidateCsv}>导出 CSV（候选人）</Button>
            <Button variant="outline" onClick={handleExportPositionCsv}>导出 CSV（岗位）</Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>导入 JSON</Button>
            <Button variant="outline" onClick={handleSelfCheck}>数据自检</Button>
            <Button
              variant="outline"
              className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => setConfirmClear(true)}
            >
              清空所有数据
            </Button>
            <Button variant="outline" onClick={() => refresh()} disabled={loading}>刷新</Button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {/* 拖拽导入区 */}
          <div
            className={cn(
              "rounded-lg border border-dashed px-4 py-6 text-center text-sm",
              dragOver ? "border-blue-300 bg-blue-50/50 text-blue-600" : "border-gray-200 text-gray-400"
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            {busy ? "正在处理…" : "把导出的 recruit-data JSON 拖到这里，或点上面的「导入 JSON」选择文件"}
          </div>

          {loadError && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
              读取云端数据失败：{loadError}
            </div>
          )}

          {importIssues && (
            <div className="space-y-2">
              <div className="text-sm font-medium text-red-600">导入失败：下列 {importIssues.length} 个问题需要修正后再导入（现有数据未做任何改动）</div>
              <div className="max-h-64 overflow-y-auto rounded border border-red-100 bg-red-50/60 p-3 text-xs text-red-700">
                {importIssues.map((it, i) => (
                  <div key={i} className="py-0.5 font-mono">
                    [{it.where}]{it.field ? ` ${it.field}:` : ""} {it.message}
                  </div>
                ))}
              </div>
            </div>
          )}

          {checkResult && (
            <div className="space-y-2">
              {checkResult.length === 0 ? (
                <div className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                  自检通过：无重复 id、无引用缺失、无越界记录、无多个活跃环节、无「待安排带日期」
                </div>
              ) : (
                <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                  <div className="mb-1 font-medium">发现 {checkResult.length} 个需要注意的问题：</div>
                  {checkResult.map((it, i) => (
                    <div key={i}>· [{it.where}] {it.message}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-gray-400">
            当前云端数据：{positions.length} 个岗位 · {candidates.length} 位候选人 · 环节阈值 {settings.todoAlertWorkdays} 个工作日
          </p>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="确定清空所有数据？"
        description={`将删除全部 ${positions.length} 个岗位与 ${candidates.length} 位候选人（含全部环节记录与结论原因），不可恢复。建议先「导出 JSON」备份。`}
        confirmLabel="清空"
        destructive
        onConfirm={handleClear}
      />
    </div>
  );
}

/* —— 部门字典：一级部门（必）→ 二级部门（可选），各自配置四环节面试官 —— */
function DepartmentDict({ departments, positions, onChange }) {
  const [expanded, setExpanded] = useState(null); // 展开的一级部门名
  const [newName, setNewName] = useState("");
  const [newChild, setNewChild] = useState(""); // { parent } 形式记录在输入框
  const [childParent, setChildParent] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null); // { kind: "dept"|"child", parent, name }

  const save = async (next) => {
    const ok = await onChange(next);
    if (ok) toast.success("部门字典已保存");
  };

  const addTop = () => {
    const name = newName.trim();
    if (!name) return toast.error("请输入一级部门名称");
    if (departments.some((d) => d.name === name)) return toast.error("同名一级部门已存在");
    setNewName("");
    save([...departments, { name, interviewers: {}, children: [] }]);
  };

  const addChild = (parent) => {
    const name = newChild.trim();
    if (!name) return toast.error("请输入二级部门名称");
    const p = departments.find((d) => d.name === parent);
    if (!p) return;
    if ((p.children || []).some((c) => c.name === name)) return toast.error("该一级部门下已有同名二级部门");
    setNewChild("");
    save(
      departments.map((d) =>
        d.name === parent ? { ...d, children: [...(d.children || []), { name, interviewers: {} }] } : d
      )
    );
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    const { kind, parent, name } = confirmDelete;
    if (kind === "dept") save(departments.filter((d) => d.name !== name));
    else
      save(
        departments.map((d) =>
          d.name === parent ? { ...d, children: (d.children || []).filter((c) => c.name !== name) } : d
        )
      );
    setConfirmDelete(null);
  };

  /** 修改面试官（dept 顶层或 child 二级），失焦保存 */
  const setInterviewer = (parent, child, type, value) => {
    save(
      departments.map((d) => {
        if (d.name !== parent) return d;
        if (!child) return { ...d, interviewers: { ...d.interviewers, [type]: value } };
        return {
          ...d,
          children: (d.children || []).map((c) =>
            c.name === child ? { ...c, interviewers: { ...c.interviewers, [type]: value } } : c
          ),
        };
      })
    );
  };

  return (
    <Card className="bg-white">
      <CardContent className="py-4">
        <div className="mb-1 text-sm font-medium text-gray-700">部门字典</div>
        <p className="mb-3 text-xs text-gray-400">
          新建岗位时从这里下拉选择部门；选中后自动带出该部门的初筛 / 业务初试 / 业务复试 / HR 面试面试官（流程中仍可手改）
        </p>

        {departments.length === 0 && (
          <p className="py-4 text-center text-sm text-gray-300">还没有部门，先添加一级部门</p>
        )}

        <div className="space-y-2">
          {departments.map((d) => {
            const open = expanded === d.name;
            return (
              <div key={d.name} className="rounded-lg border border-gray-100">
                <div
                  className="flex items-center gap-2 px-3 py-2"
                >
                  <button className="flex items-center gap-1 text-sm font-medium text-gray-700" onClick={() => setExpanded(open ? null : d.name)}>
                    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    {d.name}
                  </button>
                  {(d.children || []).length > 0 && (
                    <span className="rounded bg-gray-100 px-1.5 text-xs text-gray-500">二级 ×{(d.children || []).length}</span>
                  )}
                  <span className="text-xs text-gray-400">{positions.filter((p) => p.dept === d.name || p.dept?.startsWith(d.name + "/")).length} 个岗位在用</span>
                  <button
                    className="ml-auto text-xs text-red-400 hover:text-red-600"
                    onClick={() => setConfirmDelete({ kind: "dept", name: d.name })}
                  >
                    删除
                  </button>
                </div>

                {open && (
                  <div className="space-y-3 border-t border-gray-100 px-3 py-3">
                    <InterviewerGrid
                      label={`${d.name}（一级部门直接使用时）`}
                      interviewers={d.interviewers}
                      onSet={(type, value) => setInterviewer(d.name, null, type, value)}
                    />

                    {/* 二级部门 */}
                    {(d.children || []).map((c) => (
                      <div key={c.name} className="rounded border border-gray-100 bg-gray-50/50 p-2.5">
                        <div className="mb-1.5 flex items-center gap-2">
                          <span className="text-sm text-gray-700">{c.name}</span>
                          <span className="text-xs text-gray-400">{positions.filter((p) => p.dept === `${d.name}/${c.name}`).length} 个岗位在用</span>
                          <button
                            className="ml-auto text-xs text-red-400 hover:text-red-600"
                            onClick={() => setConfirmDelete({ kind: "child", parent: d.name, name: c.name })}
                          >
                            删除
                          </button>
                        </div>
                        <InterviewerGrid
                          interviewers={c.interviewers}
                          onSet={(type, value) => setInterviewer(d.name, c.name, type, value)}
                        />
                      </div>
                    ))}

                    {/* 添加二级部门 */}
                    <div className="flex items-center gap-2">
                      <input
                        className="h-8 flex-1 rounded border border-gray-200 px-2 text-sm focus:border-blue-300 focus:outline-none"
                        placeholder="添加二级部门名称（可选）"
                        value={childParent === d.name ? newChild : ""}
                        onFocus={() => setChildParent(d.name)}
                        onChange={(e) => { setChildParent(d.name); setNewChild(e.target.value); }}
                        onKeyDown={(e) => { if (e.key === "Enter") addChild(d.name); }}
                      />
                      <Button size="sm" variant="outline" className="h-8" onClick={() => addChild(d.name)}>
                        <Plus size={14} className="mr-1" /> 添加
                      </Button>
                    </div>
                    <p className="text-xs text-gray-300">岗位选到二级部门时，用的是二级部门自己的面试官配置</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 添加一级部门 */}
        <div className="mt-3 flex items-center gap-2 border-t border-gray-50 pt-3">
          <input
            className="h-9 flex-1 rounded border border-gray-200 px-3 text-sm focus:border-blue-300 focus:outline-none"
            placeholder="添加一级部门名称"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") addTop(); }}
          />
          <Button size="sm" className="h-9" onClick={addTop}>
            <Plus size={14} className="mr-1" /> 添加一级部门
          </Button>
        </div>
      </CardContent>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={() => setConfirmDelete(null)}
        title={`确定删除「${confirmDelete?.name}」？`}
        description={
          confirmDelete
            ? `删除后，新建/编辑岗位时将不再出现该部门${confirmDelete.kind === "dept" ? "（含其全部二级部门）" : ""}；已引用它的岗位显示不受影响。`
            : ""
        }
        confirmLabel="删除"
        destructive
        onConfirm={handleDelete}
      />
    </Card>
  );
}

/** 四个环节面试官的编辑网格（失焦保存） */
function InterviewerGrid({ label, interviewers, onSet }) {
  return (
    <div>
      {label && <div className="mb-1.5 text-xs text-gray-400">{label}</div>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {DEPT_STAGE_TYPES.map((t) => (
          <div key={t}>
            <div className="text-xs text-gray-400">{STAGE_TYPE_LABEL[t]}面试官</div>
            <input
              key={`${label || ""}-${t}-${interviewers?.[t] || ""}`}
              className="mt-1 h-8 w-full rounded border border-gray-200 px-2 text-sm focus:border-blue-300 focus:outline-none"
              defaultValue={interviewers?.[t] || ""}
              placeholder="—"
              onBlur={(e) => {
                if (e.target.value.trim() !== (interviewers?.[t] || ""))
                  onSet(t, e.target.value.trim());
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* —— 城市字典：新建岗位时多选 —— */
function CityDict({ cities, positions, onChange }) {
  const [newCity, setNewCity] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  const save = async (next) => {
    const ok = await onChange(next);
    if (ok) toast.success("城市字典已保存");
  };

  const add = () => {
    const name = newCity.trim();
    if (!name) return toast.error("请输入城市名称");
    if (cities.includes(name)) return toast.error("同名城市已存在");
    setNewCity("");
    save([...cities, name]);
  };

  const remove = (name) => {
    save(cities.filter((x) => x !== name));
    setConfirmDelete(null);
  };

  return (
    <Card className="bg-white">
      <CardContent className="py-4">
        <div className="mb-1 text-sm font-medium text-gray-700">城市字典</div>
        <p className="mb-3 text-xs text-gray-400">新建岗位时从这里多选工作城市，一个岗位可以对应多个城市</p>
        <div className="flex flex-wrap gap-1.5">
          {cities.length === 0 && <span className="text-sm text-gray-300">还没有城市，先在下方添加</span>}
          {cities.map((name) => {
            const used = positions.filter((p) => (p.cities || []).includes(name)).length;
            return (
              <button
                key={name}
                title={`${used} 个岗位在用`}
                className="group inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm text-gray-600 hover:border-blue-300"
              >
                {name}
                <X
                  size={13}
                  className="text-gray-300 hover:text-red-500"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDelete(name);
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-gray-50 pt-3">
          <input
            className="h-9 flex-1 rounded border border-gray-200 px-3 text-sm focus:border-blue-300 focus:outline-none"
            placeholder="添加城市名称"
            value={newCity}
            onChange={(e) => setNewCity(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          />
          <Button size="sm" className="h-9" onClick={add}>
            <Plus size={14} className="mr-1" /> 添加城市
          </Button>
        </div>
      </CardContent>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={() => setConfirmDelete(null)}
        title={`确定删除城市「${confirmDelete}」？`}
        description={`删除后新建岗位时不再出现该城市；已选择它的岗位显示不受影响。`}
        confirmLabel="删除"
        destructive
        onConfirm={() => remove(confirmDelete)}
      />
    </Card>
  );
}
