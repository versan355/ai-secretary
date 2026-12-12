"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Calendar, Check, Trash2 } from "lucide-react";
import { notifyDataChanged } from "@/lib/ui";

interface Task {
  id: number; meeting_id: number | null; project_id: number | null;
  title: string; status: string; priority: string; deadline: string | null;
  source: string; created_at: string; completed_at: string | null;
  meeting_title: string | null;
}

const COLUMNS = [
  { key: "todo", name: "Сделать", dot: "#6319EE" },
  { key: "in_progress", name: "В работе", dot: "#F59E0B" },
  { key: "done", name: "Сделано", dot: "#0E9F6E" },
];

const PRIO: Record<string, { label: string; cls: string }> = {
  high: { label: "Высокий", cls: "bg-danger-bg text-danger" },
  medium: { label: "Средний", cls: "bg-warn-bg text-warn" },
  low: { label: "Низкий", cls: "bg-panel text-text-2" },
};

const FILTERS = [
  { key: "all", name: "Все" },
  ...COLUMNS.map((c) => ({ key: c.key, name: c.name })),
];

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/tasks");
    const data = await res.json();
    setTasks(data.items || []);
    notifyDataChanged();
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(
    () => (filter === "all" ? tasks : tasks.filter((t) => t.status === filter)),
    [tasks, filter]
  );

  const toggleDone = async (t: Task) => {
    await fetch(`/api/tasks/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: t.status === "done" ? "todo" : "done" }),
    });
    load();
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: tasks.length };
    for (const col of COLUMNS) c[col.key] = tasks.filter((t) => t.status === col.key).length;
    return c;
  }, [tasks]);

  return (
    <>
      <div className="topbar h-[76px] bg-white border-b border-[#ECEAF4] flex items-center px-8 gap-4 shrink-0">
        <div>
          <div className="text-[22px] font-bold tracking-tight">Задачи</div>
          <div className="text-[13px] text-text-3 mt-0.5">
            {tasks.length} задач · {new Set(tasks.filter((t) => t.project_id).map((t) => t.project_id)).size} проекта
          </div>
        </div>
        <div className="ml-auto flex items-center gap-4">
          <div className="flex gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={`flex items-center gap-1.5 h-[38px] px-4 rounded-full text-[13.5px] font-semibold cursor-pointer transition ${
                  filter === f.key ? "bg-primary text-white shadow-cta" : "bg-panel text-text-2 hover:bg-lavender-bg"
                }`}
                onClick={() => setFilter(f.key)}
              >
                {f.name} <span className={filter === f.key ? "opacity-75" : "text-text-3"}>{counts[f.key] || 0}</span>
              </button>
            ))}
          </div>
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <Plus size={18} strokeWidth={2.4} /> Задача
          </button>
        </div>
      </div>

      <div className="flex-1 px-8 py-6 flex gap-5 overflow-x-auto">
        {COLUMNS.map((col) => {
          const colTasks = filtered.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className={`flex-1 rounded-[18px] p-4 flex flex-col gap-3 min-w-[340px] ${col.key === "done" ? "bg-[#EDF7F1]" : "bg-panel"}`}
            >
              <div className="flex items-center gap-2.5 px-1 pb-1">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: col.dot }} />
                <div className="text-[15px] font-bold">{col.name}</div>
                <div className="text-xs font-bold bg-white text-text-2 px-2.5 py-0.5 rounded-full">{colTasks.length}</div>
              </div>
              {colTasks.length === 0 && (
                <div className="text-[13px] text-text-3 px-2 py-4">Задач нет</div>
              )}
              {colTasks.map((t) => (
                <div
                  key={t.id}
                  className={`bg-white rounded-2xl px-4 py-3.5 shadow-[0_2px_10px_rgba(26,21,51,0.06)] flex flex-col gap-2.5 cursor-pointer hover:shadow-md transition ${t.status === "done" ? "opacity-80" : ""}`}
                  onClick={() => setEditing(t)}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`flex-1 text-[14.5px] font-semibold leading-snug ${t.status === "done" ? "text-text-3 line-through decoration-[#C9BCF5]" : ""}`}>
                      {t.title}
                    </div>
                    <button
                      className={`w-[22px] h-[22px] rounded-full shrink-0 cursor-pointer flex items-center justify-center transition ${
                        t.status === "done" ? "bg-ok" : "border-2 border-[#C9BCF5] hover:border-primary"
                      }`}
                      onClick={(e) => { e.stopPropagation(); toggleDone(t); }}
                      title={t.status === "done" ? "Вернуть в работу" : "Отметить сделанным"}
                    >
                      {t.status === "done" && <Check size={13} className="text-white" strokeWidth={3.4} />}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`chip ${PRIO[t.priority]?.cls || PRIO.medium.cls}`}>{PRIO[t.priority]?.label}</span>
                    {t.meeting_title ? (
                      <span className="chip bg-lavender-bg text-primary max-w-[240px] overflow-hidden text-ellipsis">
                        из встречи: {t.meeting_title}
                      </span>
                    ) : (
                      <span className="chip bg-panel text-text-2">создана вручную</span>
                    )}
                  </div>
                  {t.status === "done" ? (
                    t.completed_at && <div className="text-[12.5px] text-ok font-semibold">выполнено {t.completed_at.slice(0, 10)}</div>
                  ) : (
                    t.deadline && (
                      <div className="flex items-center gap-1.5 text-[12.5px] text-text-3">
                        <Calendar size={14} /> до {t.deadline}
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {editing && <TaskModal task={editing} onClose={() => { setEditing(null); load(); }} />}
      {creating && <TaskModal onClose={() => { setCreating(false); load(); }} />}
    </>
  );
}

function TaskModal({ task, onClose }: { task?: Task; onClose: () => void }) {
  const isNew = !task;
  const [title, setTitle] = useState(task?.title || "");
  const [status, setStatus] = useState(task?.status || "todo");
  const [priority, setPriority] = useState(task?.priority || "medium");
  const [deadline, setDeadline] = useState(task?.deadline || "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      if (isNew) {
        await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, status, priority, deadline: deadline || null }),
        });
      } else {
        await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, status, priority, deadline: deadline || null }),
        });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!task || !confirm("Удалить задачу?")) return;
    setBusy(true);
    try {
      await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-6" onClick={onClose}>
      <div className="card w-full max-w-md p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-bold">{isNew ? "Новая задача" : "Редактировать задачу"}</div>
          {!isNew && (
            <button className="text-text-3 hover:text-danger cursor-pointer" onClick={remove} title="Удалить">
              <Trash2 size={18} />
            </button>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <input className="input" placeholder="Название задачи" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <label className="text-xs text-text-3">
              Статус
              <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="todo">Сделать</option>
                <option value="in_progress">В работе</option>
                <option value="done">Сделано</option>
              </select>
            </label>
            <label className="text-xs text-text-3">
              Приоритет
              <select className="input mt-1" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="high">Высокий</option>
                <option value="medium">Средний</option>
                <option value="low">Низкий</option>
              </select>
            </label>
            <label className="text-xs text-text-3">
              Дедлайн
              <input type="date" className="input mt-1" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
          </div>
          <button className="btn-primary w-full" onClick={save} disabled={busy}>
            {busy ? "Сохраняем…" : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}
