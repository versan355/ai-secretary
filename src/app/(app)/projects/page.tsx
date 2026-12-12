"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, FolderOpen, Pencil, Trash2, X } from "lucide-react";
import { notifyDataChanged } from "@/lib/ui";

interface Project {
  id: number; name: string; created_at: string;
  meetings_count: number; open_tasks_count: number;
}

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/projects");
    const data = await res.json();
    setProjects(data.items || []);
    notifyDataChanged();
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (p: Project) => {
    if (!confirm(`Удалить проект «${p.name}»? Встречи и задачи останутся, но потеряют привязку.`)) return;
    await fetch(`/api/projects/${p.id}`, { method: "DELETE" });
    load();
  };

  return (
    <>
      <div className="topbar h-[76px] bg-white border-b border-[#ECEAF4] flex items-center px-8 gap-4 shrink-0">
        <div>
          <div className="text-[22px] font-bold tracking-tight">Проекты</div>
          <div className="text-[13px] text-text-3 mt-0.5">{projects.length} проектов</div>
        </div>
        <div className="ml-auto">
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <Plus size={18} strokeWidth={2.4} /> Проект
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-7">
        {projects.length === 0 && (
          <div className="card p-8 text-center text-text-3 text-[15px]">
            Проектов пока нет. Создайте первый — и привязывайте встречи к нему.
          </div>
        )}
        <div className="grid grid-cols-3 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="card px-6 py-5 flex flex-col gap-3 cursor-pointer hover:shadow-md transition" onClick={() => router.push(`/meetings?projectId=${p.id}`)}>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-lavender-bg text-primary flex items-center justify-center shrink-0">
                  <FolderOpen size={20} />
                </div>
                <div className="text-[16px] font-semibold truncate flex-1">{p.name}</div>
              </div>
              <div className="flex gap-4 text-[13px] text-text-3">
                <span>{p.meetings_count} встреч</span>
                <span>{p.open_tasks_count} открытых задач</span>
              </div>
              <div className="flex gap-2 mt-1">
                <button className="btn-outline h-9 text-xs" onClick={(e) => { e.stopPropagation(); setEditing(p); }}>
                  <Pencil size={13} /> Переименовать
                </button>
                <button className="icon-btn w-9 h-9 hover:text-danger" onClick={(e) => { e.stopPropagation(); remove(p); }}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {creating && <ProjectModal onClose={() => { setCreating(false); load(); }} />}
      {editing && <ProjectModal project={editing} onClose={() => { setEditing(null); load(); }} />}
    </>
  );
}

function ProjectModal({ project, onClose }: { project?: Project; onClose: () => void }) {
  const isNew = !project;
  const [name, setName] = useState(project?.name || "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      if (isNew) {
        await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
      } else {
        await fetch(`/api/projects/${project.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-6" onClick={onClose}>
      <div className="card w-full max-w-md p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-bold">{isNew ? "Новый проект" : "Переименовать проект"}</div>
          <button className="text-text-3 hover:text-ink-2 cursor-pointer" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="flex flex-col gap-3">
          <input className="input" placeholder="Название проекта" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <button className="btn-primary w-full" onClick={save} disabled={busy}>
            {busy ? "Сохраняем…" : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}
