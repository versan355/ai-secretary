"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search, Bell, Plus, Clock, Calendar, Users, Upload,
  AudioWaveform, FolderOpen, CheckSquare, Folder, ChevronRight,
} from "lucide-react";
import { fmtDateTime, fmtDuration, fmtHours, statusChip, initialsOf, AVATAR_CLASSES } from "@/lib/format";
import { notifyDataChanged } from "@/lib/ui";

interface MeetingItem {
  id: number;
  title: string;
  status: string;
  status_detail: string | null;
  created_at: string;
  source_type: string;
  file_duration: number | null;
  summary: string | null;
  participants: string | null;
  project_id: number | null;
  project_name: string | null;
}

interface Stats {
  meetings_month: number;
  hours_total: number;
  tasks_total: number;
  projects_total: number;
}

interface ProjectItem { id: number; name: string }

export default function MeetingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");

  const [items, setItems] = useState<MeetingItem[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [q, setQ] = useState("");
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [showUpload, setShowUpload] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    const url = new URL("/api/meetings", window.location.origin);
    if (q.trim()) url.searchParams.set("q", q.trim());
    if (projectId) url.searchParams.set("projectId", projectId);
    const res = await fetch(url.toString());
    const data = await res.json();
    setItems(data.items || []);
    setStats(data.stats || null);
    notifyDataChanged();
  }, [q, projectId]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    fetch("/api/projects").then((r) => r.json()).then((d) => setProjects(d.items || []));
  }, []);

  // опрос статусов, пока есть встречи в обработке
  const busy = items.some((i) => ["processing", "transcribing", "analyzing"].includes(i.status));
  useEffect(() => {
    if (busy && !timer.current) {
      timer.current = setInterval(load, 3000);
    } else if (!busy && timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    return () => {
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
    };
  }, [busy, load]);

  const processing = items.filter((i) => ["processing", "transcribing", "analyzing"].includes(i.status)).length;

  return (
    <>
      <div className="topbar h-[76px] bg-white border-b border-[#ECEAF4] flex items-center px-8 gap-4 shrink-0">
        <div className="flex items-center gap-2.5 h-11 bg-panel rounded-xl px-4 w-full max-w-[560px] text-text-3 text-[14.5px]">
          <Search size={18} />
          <input
            className="bg-transparent outline-none flex-1 text-ink-2"
            placeholder="Поиск по встречам"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex-1" />
        <div className="icon-btn"><Bell size={20} /></div>
        <button className="btn-primary" onClick={() => setShowUpload(true)}>
          <Plus size={18} strokeWidth={2.4} /> Новая встреча
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-7 flex flex-col gap-5">
        {stats && (
          <div className="grid grid-cols-4 gap-5">
            <StatTile label="Встреч за месяц" value={String(stats.meetings_month)} icon={<AudioWaveform size={20} />} />
            <StatTile label="Часов записано" value={fmtHours(stats.hours_total)} icon={<Clock size={20} />} />
            <StatTile label="Задач в трекере" value={String(stats.tasks_total)} icon={<CheckSquare size={20} />} />
            <StatTile label="Активных проектов" value={String(stats.projects_total)} icon={<FolderOpen size={20} />} />
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="text-[18px] font-bold">
            {projectId
              ? `Встречи проекта «${projects.find((p) => String(p.id) === projectId)?.name || ""}»`
              : q.trim()
                ? `Результаты поиска: «${q.trim()}»`
                : "Недавние встречи"}
          </div>
          {projectId && (
            <button className="text-primary text-sm font-semibold cursor-pointer" onClick={() => router.push("/meetings")}>
              Показать все →
            </button>
          )}
        </div>

        {processing > 0 && (
          <div className="chip-warn self-start">
            Идёт обработка встреч: {processing}. Статус обновляется автоматически…
          </div>
        )}

        {items.length === 0 && (
          <div className="card p-8 text-center text-text-3 text-[15px]">
            Встреч пока нет. Нажмите «Новая встреча» или перетащите аудио-файл на страницу.
          </div>
        )}

        {items.map((m) => {
          const chip = statusChip(m.status, m.status_detail);
          const avatars = initialsOf(m.participants);
          return (
            <div
              key={m.id}
              className="card px-6 py-[18px] flex flex-col gap-2 cursor-pointer hover:shadow-md transition"
              onClick={() => router.push(`/meetings/${m.id}`)}
            >
              <div className="flex items-center gap-3">
                <div className="text-[16.5px] font-semibold truncate">{m.title}</div>
                <div className="ml-auto flex gap-2 shrink-0">
                  {m.project_name && <span className="chip-project">{m.project_name}</span>}
                  <span className={chip.cls} title={m.status_detail || ""}>{chip.label}</span>
                </div>
              </div>
              <div className="flex items-center gap-5 text-[13px] text-text-3">
                {m.file_duration ? (
                  <span className="flex items-center gap-1.5"><Clock size={15} />{fmtDuration(m.file_duration)}</span>
                ) : m.source_type === "text" ? (
                  <span className="flex items-center gap-1.5"><AudioWaveform size={15} />Текстовый транскрипт</span>
                ) : null}
                <span className="flex items-center gap-1.5"><Calendar size={15} />{fmtDateTime(m.created_at)}</span>
                {avatars.length > 0 && (
                  <span className="flex items-center gap-1.5"><Users size={15} />{avatars.length ? `${avatars.length} участника` : ""}</span>
                )}
              </div>
              <div className="flex items-center gap-4">
                <div className="flex-1 text-[13.5px] text-text-2 truncate">
                  {m.summary || (m.status === "error" ? m.status_detail : "Summary появится после обработки…")}
                </div>
                {avatars.length > 0 && (
                  <div className="flex">
                    {avatars.map((a, i) => (
                      <div
                        key={i}
                        className={`avatar w-7 h-7 text-[10px] border-2 border-white ${AVATAR_CLASSES[i % 3]} ${i > 0 ? "-ml-2" : ""}`}
                      >
                        {a}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <button
          className="border-2 border-dashed border-[#C9BCF5] rounded-card py-6 px-6 flex items-center gap-4 text-primary bg-[#FBFAFE] hover:bg-lavender-bg transition cursor-pointer"
          onClick={() => setShowUpload(true)}
        >
          <div className="w-12 h-12 rounded-xl bg-lavender-bg flex items-center justify-center">
            <Upload size={24} />
          </div>
          <div className="text-left">
            <div className="text-[15px] font-semibold">Перетащите аудио или файл транскрипта, чтобы добавить встречу</div>
            <div className="text-[13px] text-text-3 mt-0.5">MP3, M4A, WAV, OGG или TXT · до 500 МБ, длинные записи режутся автоматически</div>
          </div>
        </button>
      </div>

      {showUpload && (
        <UploadModal
          projects={projects}
          onClose={() => setShowUpload(false)}
          onDone={() => {
            setShowUpload(false);
            load();
          }}
        />
      )}
    </>
  );
}

function StatTile({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="card px-6 py-[18px] flex items-center justify-between">
      <div>
        <div className="text-[13px] text-text-3 mb-1.5">{label}</div>
        <div className="text-[27px] font-bold tracking-tight">{value}</div>
      </div>
      <div className="w-11 h-11 rounded-xl bg-lavender-bg text-primary flex items-center justify-center">{icon}</div>
    </div>
  );
}

function UploadModal({
  projects,
  onClose,
  onDone,
}: {
  projects: ProjectItem[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"audio" | "text">("audio");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = (f: File | null) => {
    if (!f) return;
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      if (mode === "audio") {
        if (!file) { setError("Выберите аудио-файл"); setBusy(false); return; }
        fd.append("file", file);
      } else {
        if (!text.trim()) { setError("Вставьте текст транскрипта"); setBusy(false); return; }
        fd.append("text", text);
      }
      if (title.trim()) fd.append("title", title.trim());
      if (projectId) fd.append("projectId", projectId);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Ошибка загрузки"); setBusy(false); return; }
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-6" onClick={onClose}>
      <div className="card w-full max-w-lg p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-bold">Новая встреча</div>
          <button className="text-text-3 hover:text-ink-2 cursor-pointer" onClick={onClose}><Plus size={22} className="rotate-45" /></button>
        </div>

        <div className="flex gap-2 mb-5">
          <button
            className={`chip h-9 px-4 text-sm cursor-pointer ${mode === "audio" ? "bg-primary text-white" : "bg-panel text-text-2"}`}
            onClick={() => setMode("audio")}
          >
            Аудио-файл
          </button>
          <button
            className={`chip h-9 px-4 text-sm cursor-pointer ${mode === "text" ? "bg-primary text-white" : "bg-panel text-text-2"}`}
            onClick={() => setMode("text")}
          >
            У меня есть текст
          </button>
        </div>

        {mode === "audio" ? (
          <div
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition ${
              dragOver ? "border-primary bg-lavender-bg" : "border-[#C9BCF5] bg-[#FBFAFE]"
            }`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files?.[0] || null); }}
          >
            <Upload size={26} className="mx-auto text-primary" />
            {file ? (
              <div className="mt-2 text-[15px] font-semibold text-ink-2">{file.name}</div>
            ) : (
              <div className="mt-2 text-[15px] font-semibold text-primary">Выберите файл или перетащите сюда</div>
            )}
            <div className="text-xs text-text-3 mt-1">MP3, M4A, WAV, OGG, WEBM, AAC, FLAC · до 500 МБ</div>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept=".mp3,.m4a,.wav,.ogg,.webm,.aac,.flac,audio/*"
              onChange={(e) => pickFile(e.target.files?.[0] || null)}
            />
          </div>
        ) : (
          <textarea
            className="input h-40 py-3 resize-none"
            placeholder="Вставьте текст транскрипта встречи…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        )}

        <div className="flex flex-col gap-3 mt-4">
          <input className="input" placeholder="Название встречи (необязательно)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Без проекта</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {error && <div className="text-danger text-sm bg-danger-bg rounded-xl px-4 py-2.5">{error}</div>}
          <button className="btn-primary w-full" onClick={submit} disabled={busy}>
            {busy ? "Загружаем…" : mode === "audio" ? "Загрузить и обработать" : "Сохранить и проанализировать"}
          </button>
        </div>
      </div>
    </div>
  );
}
