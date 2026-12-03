
// 新建/编辑候选人弹窗：只维护姓名 / 应聘岗位 / 电话 / 邮箱 / 简历链接 / 备注，阶段推进在右侧面板做

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const EMPTY = {
  name: "", positionId: "",
  phone: "", email: "",
  resumesText: "", note: "",
};

export function parseResumes(text) {
  return (text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((s) => s.trim());
      if (parts.length === 1) return { label: "简历", url: parts[0], kind: "link" };
      const kind = ["pdf", "word", "image", "link"].includes(parts[2]) ? parts[2] : "link";
      return { label: parts[0] || "简历", url: parts[1] || "", kind };
    })
    .filter((r) => r.url);
}

export function formatResumes(resumes) {
  return (resumes || []).map((r) => `${r.label} | ${r.url}${r.kind && r.kind !== "link" ? ` | ${r.kind}` : ""}`).join("\n");
}

export function CandidateDialog({ open, onOpenChange, editing, positions, presetPositionId, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({
        name: editing.name || "",
        positionId: String(editing.positionId || ""),
        phone: editing.phone || "",
        email: editing.email || "",
        resumesText: formatResumes(editing.resumes),
        note: editing.note || "",
      });
    } else {
      setForm({ ...EMPTY, positionId: presetPositionId ? String(presetPositionId) : "" });
    }
  }, [open, editing, presetPositionId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSave = async () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "姓名必填";
    if (!form.positionId) errs.positionId = "请选择岗位";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const data = {
      name: form.name.trim(),
      positionId: Number(form.positionId),
      phone: form.phone.trim(),
      email: form.email.trim(),
      resumes: parseResumes(form.resumesText),
      note: form.note,
    };
    const ok = await onSave(data, editing?.id);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "编辑候选人" : "新建候选人"}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>姓名 *</Label>
            <Input value={form.name} className={errors.name ? "border-red-400" : ""} onChange={set("name")} />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
          </div>
          <div>
            <Label>应聘岗位 *</Label>
            <Select value={form.positionId} onValueChange={(v) => setForm((f) => ({ ...f, positionId: v }))}>
              <SelectTrigger className={errors.positionId ? "border-red-400" : ""}>
                <SelectValue placeholder="选择岗位" />
              </SelectTrigger>
              <SelectContent>
                {positions.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.title}{p.status !== "open" ? `（${p.status === "paused" ? "暂停" : "关闭"}）` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.positionId && <p className="mt-1 text-xs text-red-500">{errors.positionId}</p>}
          </div>
          <div>
            <Label>电话</Label>
            <Input value={form.phone} onChange={set("phone")} />
          </div>
          <div>
            <Label>邮箱</Label>
            <Input value={form.email} onChange={set("email")} />
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <Label>简历链接（只存链接，不上传文件）</Label>
            <Textarea
              rows={3}
              value={form.resumesText}
              onChange={set("resumesText")}
              placeholder={"每行一条：名称 | 地址\n如：BOSS 简历 | https://..."}
            />
          </div>
          <div>
            <Label>备注</Label>
            <Textarea rows={2} value={form.note} onChange={set("note")} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={handleSave}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
