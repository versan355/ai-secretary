"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft, Clock, Calendar, Users, Download, Trash2, Play, Pause,
  MessageSquare, CheckCircle2, CheckSquare, Sparkles, Send, Sun,
} from "lucide-react";
import { fmtDateTime, fmtDuration, statusChip } from "@/lib/format";

interface AiTask { title: string; priority: string; deadline: string | null; added_to_tracker: boolean }

interface Meeting {
  id: number; title: string; status: string; status_detail: string | null;
  created_at: string; source_type: string; file_name: string | null;
  file_size: number | null; file_duration: number | null;
  transcript: string | null; summary: string | null;
  decisions: string[]; ai_tasks: AiTask[]; participants: string[];
  project_id: number | null; project_name: string | null;
}

const PRIO_LABEL: Record<string, string> = { high: "Высокий", medium: "Средний", low: "Низкий" };

export default function MeetingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [m, setM] = useState<Meeting | null>(null);
  const [tab, setTab] = useState<"overview" | "transcript" | "audio">("overview");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [chat, setChat] = useState<{ role: "user" | "ai"; content: string }[]>([]);
  const [question, setQuestion] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [projects, setProjects] = useState<{ id: number; name: string }[]>([]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/meetings/${id}`);
    if (res.status === 400 || res.status === 401) { router.push("/meetings"); return; }
    setM(await res.json());
  }, [id, router]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch("/api/projects").then((r) => r.json()).then((d) => setProjects(d.items || []));
  }, []);

  const busy = m && ["processing", "transcribing", "analyzing"].includes(m.status);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [busy, load]);

  if (!m) return <div className="flex-1 flex items-center justify-center text-text-3">Загрузка…</div>;

  const chip = statusChip(m.status, m.status_detail);

  const toggle = (i: number) => {
    setSelected((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  };

  const addTasks = async () => {
    if (!selected.size) return;
    await fetch(`/api/meetings/${id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ indexes: Array.from(selected) }),
    });
    setSelected(new Set());
    load();
  };

  const sendQuestion = async (q?: string) => {
    const text = (q ?? question).trim();
    if (!text || chatBusy) return;
    setChat((c) => [...c, { role: "user", content: text }]);
    setQuestion("");
    setChatBusy(true);
    try {
      const res = await fetch(`/api/meetings/${id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const data = await res.json();
      setChat((c) => [...c, { role: "ai", content: data.answer || data.error || "Ошибка" }]);
    } finally {
      setChatBusy(false);
    }
  };

  const deleteMeeting = async () => {
    if (!confirm("Удалить эту встречу? Задачи из трекера останутся.")) return;
    await fetch(`/api/meetings/${id}`, { method: "DELETE" });
    router.push("/meetings");
  };

  const changeProject = async (pid: string) => {
    await fetch(`/api/meetings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: pid === "" ? null : Number(pid) }),
    });
    load();
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 flex flex-col gap-4">
      <div className="card px-6 py-5 flex items-center gap-4">
        <button className="icon-btn w-10 h-10" onClick={() => router.push("/meetings")}>
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0">
          <div className="text-xl font-bold truncate">{m.title}</div>
          <div className="flex items-center gap-4 text-[13px] text-text-3 mt-1">
            <span className="flex items-center gap-1.5"><Calendar size={15} />{fmtDateTime(m.created_at)}</span>
            {m.file_duration ? <span className="flex items-center gap-1.5"><Clock size={15} />{fmtDuration(m.file_duration)}</span> : null}
            {m.participants.length > 0 && (
              <span className="flex items-center gap-1.5"><Users size={15} />{m.participants.length} участника</span>
            )}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2.5 shrink-0">
          {m.project_name && <span className="chip-project">{m.project_name}</span>}
          <span className={chip.cls}>{chip.label}</span>
          <a className="btn-outline" href={`/api/meetings/${id}/export`}>
            <Download size={16} /> Экспорт
          </a>
          <button className="icon-btn w-10 h-10 hover:text-danger" title="Удалить встречу" onClick={deleteMeeting}>
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      {busy && (
        <div className="card px-6 py-8 text-center">
          <div className="text-[15px] font-semibold">{chip.label}</div>
          <div className="text-sm text-text-3 mt-1">{m.status_detail || "Пожалуйста, подождите…"}</div>
        </div>
      )}

      {m.status === "error" && (
        <div className="card px-6 py-6">
          <div className="chip-err self-start mb-2">Ошибка обработки</div>
          <div className="text-sm text-text-2">{m.status_detail}</div>
          <div className="text-xs text-text-3 mt-2">Проверьте ключ OpenAI в «Настройках» и загрузите встречу заново.</div>
        </div>
      )}

      {m.source_type === "audio" && m.status === "ready" && <Player meetingId={m.id} />}

      {!busy && m.status !== "error" && (
        <div className="flex gap-2.5">
          <button className={`chip h-10 px-5 text-[14px] cursor-pointer ${tab === "overview" ? "bg-primary text-white shadow-cta" : "bg-white text-text-2 shadow-card"}`} onClick={() => setTab("overview")}>Обзор</button>
          <button className={`chip h-10 px-5 text-[14px] cursor-pointer ${tab === "transcript" ? "bg-primary text-white shadow-cta" : "bg-white text-text-2 shadow-card"}`} onClick={() => setTab("transcript")}>Транскрипт</button>
        </div>
      )}

      {!busy && m.status !== "error" && (
        <div className="flex gap-5 items-start">
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            {tab === "overview" && (
              <>
                <div className="card px-6 py-[18px]">
                  <CardHead icon={<MessageSquare size={18} />} title="Краткое содержание" />
                  <p className="text-[14.5px] leading-[1.65] text-[#44415C] whitespace-pre-line">
                    {m.summary || "—"}
                  </p>
                </div>

                {m.decisions.length > 0 && (
                  <div className="card px-6 py-[18px]">
                    <CardHead icon={<CheckCircle2 size={18} />} title="Ключевые решения" />
                    {m.decisions.map((d, i) => (
                      <div key={i} className="flex items-start gap-3 py-1.5 text-[14.5px] text-[#44415C]">
                        <div className="w-[22px] h-[22px] rounded-full bg-ok-bg text-ok flex items-center justify-center shrink-0 mt-0.5">
                          <CheckCircle2 size={14} />
                        </div>
                        {d}
                      </div>
                    ))}
                  </div>
                )}

                {m.ai_tasks.length > 0 && (
                  <div className="card px-6 py-[18px]">
                    <CardHead icon={<CheckSquare size={18} />} title="Найденные задачи" count={m.ai_tasks.length} />
                    {m.ai_tasks.map((t, i) => (
                      <div key={i} className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 mb-2 ${t.added_to_tracker ? "opacity-50" : "bg-[#F9F8FD]"}`}>
                        {t.added_to_tracker ? (
                          <div className="w-[21px] h-[21px] rounded-md bg-primary flex items-center justify-center shrink-0 text-white">
                            <CheckSquare size={13} />
                          </div>
                        ) : (
                          <button
                            className={`w-[21px] h-[21px] rounded-md border-2 shrink-0 cursor-pointer ${selected.has(i) ? "bg-primary border-primary" : "border-[#C9BCF5] bg-white"}`}
                            onClick={() => toggle(i)}
                          >
                            {selected.has(i) && <CheckSquare size={13} className="text-white mx-auto" />}
                          </button>
                        )}
                        <div className="flex-1 text-[14px] font-medium">{t.title}</div>
                        <span className={`chip ${t.priority === "high" ? "bg-danger-bg text-danger" : t.priority === "medium" ? "bg-warn-bg text-warn" : "bg-panel text-text-2"}`}>
                          {PRIO_LABEL[t.priority] || "Средний"}
                        </span>
                        {t.deadline && <span className="text-xs text-text-3">до {t.deadline}</span>}
                        {t.added_to_tracker && <span className="text-xs text-ok font-semibold">в трекере</span>}
                      </div>
                    ))}
                    <div className="flex items-center mt-2">
                      <div className="text-[13px] text-text-3 flex-1">Отметьте задачи галочками — они появятся во вкладке «Задачи»</div>
                      <button className="btn-primary h-10 text-sm" disabled={!selected.size} onClick={addTasks}>
                        <Plus size={16} /> Добавить выбранные{selected.size ? ` (${selected.size})` : ""}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === "transcript" && (
              <div className="card px-6 py-[18px]">
                <CardHead icon={<MessageSquare size={18} />} title="Транскрипт" />
                <div className="text-[14px] leading-[1.7] text-[#44415C] whitespace-pre-line">
                  {m.transcript || "Транскрипт недоступен"}
                </div>
              </div>
            )}
          </div>

          <div className="w-[384px] shrink-0 flex flex-col gap-4">
            <div className="card px-6 py-[18px]">
              <CardHead icon={<Sun size={18} />} title="Детали встречи" />
              <div className="flex items-center justify-between py-2 text-[13.5px] border-b border-panel">
                <span className="text-text-3">Участники</span>
                <span className="font-semibold">{m.participants.length ? m.participants.join(", ") : "—"}</span>
              </div>
              <div className="flex items-center justify-between py-2 text-[13.5px] border-b border-panel">
                <span className="text-text-3">Длительность</span>
                <span className="font-semibold">{m.file_duration ? fmtDuration(m.file_duration) : "—"}</span>
              </div>
              <div className="flex items-center justify-between py-2 text-[13.5px] border-b border-panel">
                <span className="text-text-3">Проект</span>
                <select className="font-semibold text-primary bg-transparent outline-none cursor-pointer" value={m.project_id ?? ""} onChange={(e) => changeProject(e.target.value)}>
                  <option value="">Без проекта</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="flex items-center justify-between py-2 text-[13.5px]">
                <span className="text-text-3">Файл</span>
                <span className="font-semibold truncate max-w-[220px]" title={m.file_name || undefined}>
                  {m.file_name ? `${m.file_name} · ${(m.file_size! / 1048576).toFixed(0)} МБ` : "текст"}
                </span>
              </div>
            </div>

            <div className="card px-6 py-[18px] flex-1 flex flex-col">
              <CardHead icon={<Sparkles size={18} />} title="Ассистент" />
              <div className="bg-lavender-bg rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed text-[#3A2B75]">
                Привет! Я прочитал эту встречу и готов ответить на вопросы: что решили, какие дедлайны, кто за что отвечает.
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {["Что решил клиент?", "Какие дедлайны?", "Что мне сделать?"].map((s) => (
                  <button key={s} className="chip bg-white border-[1.5px] border-[#DDCFFB] text-primary h-9 cursor-pointer hover:bg-lavender-bg" onClick={() => sendQuestion(s)}>
                    {s}
                  </button>
                ))}
              </div>
              {m.status !== "ready" && (
                <div className="text-xs text-text-3 mt-3">Чат станет доступен, когда встреча будет обработана.</div>
              )}
              {chat.length > 0 && (
                <div className="mt-3 flex flex-col gap-2.5 max-h-72 overflow-y-auto">
                  {chat.map((c, i) => (
                    <div key={i} className={`text-[13.5px] rounded-2xl px-4 py-2.5 whitespace-pre-line ${c.role === "user" ? "bg-primary text-white self-end" : "bg-panel text-ink-2 self-start"}`}>
                      {c.content}
                    </div>
                  ))}
                </div>
              )}
              {chatBusy && <div className="text-xs text-text-3 mt-2">Ассистент думает…</div>}
              {m.status === "ready" && (
                <div className="mt-auto flex items-center gap-2.5 pt-4">
                  <input
                    className="input flex-1"
                    placeholder="Задайте вопрос по встрече…"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendQuestion()}
                  />
                  <button className="w-[42px] h-[42px] rounded-xl bg-gradient-to-br from-primary to-primary-dark text-white flex items-center justify-center shadow-cta cursor-pointer" onClick={() => sendQuestion()}>
                    <Send size={17} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CardHead({ icon, title, count }: { icon: React.ReactNode; title: string; count?: number }) {
  return (
    <div className="flex items-center gap-2.5 mb-3">
      <div className="w-[34px] h-[34px] rounded-[10px] bg-lavender-bg text-primary flex items-center justify-center">{icon}</div>
      <div className="text-[16px] font-bold">{title}</div>
      {count !== undefined && <div className="chip bg-lavender-bg text-primary">{count}</div>}
    </div>
  );
}

function Plus({ size, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

const WAVE_HS = Array.from({ length: 150 }, (_, i) => 8 + Math.abs(Math.sin(i * 1.1)) * 30 + Math.abs(Math.sin(i * 0.37)) * 14);

function Player({ meetingId }: { meetingId: string | number }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const waveRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const SPEEDS = [1, 1.5, 2];

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) { a.play(); setPlaying(true); } else { a.pause(); setPlaying(false); }
  };

  const seek = (e: React.MouseEvent) => {
    const a = audioRef.current;
    if (!a || !waveRef.current || !duration) return;
    const rect = waveRef.current.getBoundingClientRect();
    a.currentTime = Math.min(duration - 0.5, Math.max(0, ((e.clientX - rect.left) / rect.width) * duration));
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    if (audioRef.current) audioRef.current.playbackRate = SPEEDS[next];
  };

  const ratio = duration ? time / duration : 0;

  return (
    <div className="card px-6 py-4 flex items-center gap-5">
      <audio
        ref={audioRef}
        src={`/api/meetings/${meetingId}/audio`}
        preload="metadata"
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => setPlaying(false)}
      />
      <button
        className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center shadow-cta shrink-0 cursor-pointer"
        onClick={toggle}
      >
        {playing ? <Pause size={22} className="text-white" fill="white" /> : <Play size={22} className="text-white ml-1" fill="white" />}
      </button>
      <div ref={waveRef} className="flex-1 h-14 flex items-center gap-[3px] cursor-pointer overflow-hidden" onClick={seek}>
        {WAVE_HS.map((h, i) => (
          <div
            key={i}
            className="w-[5px] rounded-full transition-colors shrink-0"
            style={{ height: `${h}px`, background: i / WAVE_HS.length < ratio ? "#6319EE" : "#D9D2F0" }}
          />
        ))}
      </div>
      <div className="text-[13.5px] text-text-3 tabular-nums whitespace-nowrap">
        <b className="text-ink-2 font-semibold">{fmtDuration(Math.round(time)) || "0:00"}</b> / {fmtDuration(Math.round(duration)) || "…"}
      </div>
      <button className="chip bg-lavender-bg text-primary h-9 cursor-pointer" onClick={cycleSpeed}>
        {SPEEDS[speedIdx]}×
      </button>
    </div>
  );
}
