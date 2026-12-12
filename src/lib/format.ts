const MONTHS_GEN = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

export function parseDbDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");
  return isNaN(d.getTime()) ? null : d;
}

export function fmtDateTime(s: string | null | undefined): string {
  const d = parseDbDate(s);
  if (!d) return "";
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (d >= startOfToday) return `Сегодня, ${hm}`;
  if (d >= startOfYesterday) return `Вчера, ${hm}`;
  const base = `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? `${base}, ${hm}` : `${base} ${d.getFullYear()}, ${hm}`;
}

export function fmtDuration(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function fmtHours(sec: number): string {
  return (sec / 3600).toFixed(1).replace(".", ",");
}

export function statusChip(status: string, detail?: string | null): { cls: string; label: string } {
  if (status === "ready") return { cls: "chip-ok", label: "Готово" };
  if (status === "error") return { cls: "chip-err", label: "Ошибка" };
  if (status === "analyzing") return { cls: "chip-warn", label: "Анализ…" };
  return { cls: "chip-warn", label: "Транскрипция…" };
}

export function initialsOf(participantsJson: string | null | undefined): string[] {
  try {
    const arr = participantsJson ? (JSON.parse(participantsJson) as string[]) : [];
    return arr.slice(0, 3).map((p) => p.trim().slice(0, 2).toUpperCase()).filter(Boolean);
  } catch {
    return [];
  }
}

export const AVATAR_CLASSES = [
  "bg-gradient-to-br from-primary to-primary-dark",
  "bg-gradient-to-br from-[#B9A2F0] to-primary",
  "bg-gradient-to-br from-[#0E9F6E] to-[#0B7A54]",
];
