
// 招聘跟进工作台 · 页壳（顶栏 + 五页签 + 全局搜索 + 保存状态，规格包 02 §0）

import { useState } from "react";
import { Search } from "lucide-react";
import { RecruitProvider, useRecruit } from "@/contexts/RecruitContext";
import { CandidateDialog } from "@/components/recruit/CandidateDialog";
import { PositionDialog } from "@/components/recruit/PositionDialog";
import { AnalysisTab } from "@/components/recruit/tabs/AnalysisTab";
import { CandidatesTab } from "@/components/recruit/tabs/CandidatesTab";
import { DataTab } from "@/components/recruit/tabs/DataTab";
import { OverviewTab } from "@/components/recruit/tabs/OverviewTab";
import { PositionsTab } from "@/components/recruit/tabs/PositionsTab";
import { NotesTab } from "@/components/recruit/tabs/NotesTab";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "overview", label: "总览" },
  { key: "positions", label: "岗位" },
  { key: "candidates", label: "候选人" },
  { key: "analysis", label: "分析" },
  { key: "data", label: "数据" },
  { key: "notes", label: "笔记" },
];

function SaveIndicator() {
  const { saveState, retrySave } = useRecruit();
  if (saveState === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-gray-400">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
        保存中…
      </span>
    );
  }
  if (saveState === "failed") {
    return (
      <button
        className="flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-600 hover:bg-red-100"
        onClick={retrySave}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
        保存失败 · 重试
      </button>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-gray-400">
      <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
      已保存
    </span>
  );
}

function Workbench() {
  const { loading, loadError, positions, candidates, settings, savePosition, saveCandidate } = useRecruit();
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [positionDialog, setPositionDialog] = useState({ open: false, editing: null });
  const [candidateDialog, setCandidateDialog] = useState({ open: false, editing: null });
  const [panelCandidateId, setPanelCandidateId] = useState(null);
  const [candidatesPreset, setCandidatesPreset] = useState(null); // { value, seq }
  const [noteTargetId, setNoteTargetId] = useState(null);

  const handleSearch = (v) => {
    setSearch(v);
    if (v) setActiveTab("candidates");
  };

  // 总览卡片跳转：带状态预设时设置候选人页筛选（seq 保证重复点击同一卡片也生效）
  const handleCardNavigate = (tab, status) => {
    setActiveTab(tab);
    if (tab === "candidates" && status) {
      setCandidatesPreset((p) => ({ value: status, seq: (p?.seq || 0) + 1 }));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 text-gray-400">正在加载招聘工作台…</div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      {/* 顶栏 */}
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1366px] flex-wrap items-center gap-3 px-6 py-3">
          <div>
            <h1 className="text-base font-semibold text-gray-800">招聘跟进工作台</h1>
            <p className="text-xs text-gray-400">岗位画像 · 候选人阶段 · 原因分析</p>
          </div>
          <div className="relative ml-6 hidden md:block">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-300" />
            <Input
              className="h-8 w-72 pl-8"
              placeholder="搜索姓名 / 岗位 / 公司 / 原因"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <SaveIndicator />
            <Button
              variant="outline"
              className="h-8"
              onClick={() => setPositionDialog({ open: true, editing: null })}
            >
              + 新建岗位
            </Button>
            <Button
              className="h-8"
              onClick={() => setCandidateDialog({ open: true, editing: null })}
              disabled={positions.length === 0}
              title={positions.length === 0 ? "先新建至少一个岗位" : undefined}
            >
              + 新建候选人
            </Button>
          </div>
        </div>
{/* 页签 */}
<div className="mx-auto flex max-w-[1366px] flex-wrap gap-1 px-6">
{TABS.map((t) => (
            <button
              key={t.key}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm",
                activeTab === t.key
                  ? "border-blue-500 font-medium text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              )}
              onClick={() => setActiveTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {loadError && (
        <div className="mx-auto mt-4 max-w-[1366px] px-6">
          <div className="rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">
            云端数据读取失败：{loadError}。可在「数据」页刷新重试。
          </div>
        </div>
      )}

      <main className="mx-auto mt-4 max-w-[1366px] px-6">
        <div className={activeTab === "overview" ? "" : "hidden"}>
          <OverviewTab
            onNewPosition={() => setPositionDialog({ open: true, editing: null })}
            onNavigate={handleCardNavigate}
            onEditCandidate={(c) => c && setCandidateDialog({ open: true, editing: c })}
          />
        </div>
        <div className={activeTab === "positions" ? "" : "hidden"}>
          <PositionsTab
            onNewPosition={() => setPositionDialog({ open: true, editing: null })}
            onEditPosition={(p) => setPositionDialog({ open: true, editing: p })}
          />
        </div>
        <div className={activeTab === "candidates" ? "" : "hidden"}>
          <CandidatesTab
            searchQuery={search}
            onNewCandidate={() => setCandidateDialog({ open: true, editing: null })}
            onOpenPanel={(id) => setPanelCandidateId(id)}
            onEditCandidate={(c) => c && setCandidateDialog({ open: true, editing: c })}
            panelCandidateId={panelCandidateId}
            statusPreset={candidatesPreset}
            onOpenNote={(noteId) => { setNoteTargetId(noteId); setActiveTab("notes"); }}
          />
        </div>
        <div className={activeTab === "analysis" ? "" : "hidden"}>
          <AnalysisTab />
        </div>
        <div className={activeTab === "data" ? "" : "hidden"}>
          <DataTab />
        </div>
        <div className={activeTab === "notes" ? "" : "hidden"}>
          <NotesTab />
        </div>
      </main>

      <PositionDialog
        open={positionDialog.open}
        onOpenChange={(o) => setPositionDialog((s) => (o ? s : { open: false, editing: null }))}
        editing={positionDialog.editing}
        positions={positions || []}
        departments={settings.departments || []}
        cities={settings.cities || []}
        onSave={savePosition}
      />
      <CandidateDialog
        open={candidateDialog.open}
        onOpenChange={(o) => setCandidateDialog((s) => (o ? s : { open: false, editing: null }))}
        editing={candidateDialog.editing}
        positions={positions || []}
        onSave={saveCandidate}
      />
    </div>
  );
}

export default function RecruitWorkbench() {
  return (
    <RecruitProvider>
      <Workbench />
    </RecruitProvider>
  );
}
