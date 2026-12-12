import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest } from "@/lib/api";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = db
    .prepare(
      `SELECT m.*, p.name AS project_name FROM meetings m
       LEFT JOIN projects p ON p.id = m.project_id
       WHERE m.id = ? AND m.user_id = ?`
    )
    .get(Number(id), uid) as Record<string, string | number | null> | undefined;
  if (!m) return badRequest("Встреча не найдена");

  const decisions: string[] = m.decisions ? JSON.parse(m.decisions as string) : [];
  const aiTasks: { title: string; priority: string; deadline: string | null }[] = m.ai_tasks
    ? JSON.parse(m.ai_tasks as string)
    : [];
  const tasks = db
    .prepare("SELECT title, priority, deadline, status FROM tasks WHERE meeting_id = ?")
    .all(id) as { title: string; priority: string; deadline: string | null; status: string }[];

  const lines: string[] = [
    `# ${m.title}`,
    "",
    `- Дата создания: ${m.created_at}`,
    m.project_name ? `- Проект: ${m.project_name}` : "",
    m.file_duration ? `- Длительность: ${Math.round(Number(m.file_duration) / 60)} мин` : "",
    "",
    "## Краткое содержание",
    "",
    (m.summary as string) || "—",
    "",
  ];
  if (decisions.length) {
    lines.push("## Ключевые решения", "");
    decisions.forEach((d) => lines.push(`- ${d}`));
    lines.push("");
  }
  if (tasks.length || aiTasks.length) {
    lines.push("## Задачи", "");
    tasks.forEach((t) => lines.push(`- [${t.status === "done" ? "x" : " "}] ${t.title} (${t.priority}${t.deadline ? ", до " + t.deadline : ""})`));
    aiTasks.forEach((t) => lines.push(`- [ ] ${t.title} (предложена ИИ, приоритет: ${t.priority})`));
    lines.push("");
  }
  if (m.transcript) {
    lines.push("## Транскрипт", "", m.transcript as string);
  }

  const md = lines.filter((l) => l !== "").join("\n");
  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="meeting-${id}.md"`,
    },
  });
}

export const dynamic = "force-dynamic";
