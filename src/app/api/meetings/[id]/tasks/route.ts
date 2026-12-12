import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";

interface AiTask {
  title: string;
  priority: string;
  deadline: string | null;
  added_to_tracker: boolean;
}

function loadAiTasks(uid: number, id: number) {
  return db
    .prepare("SELECT ai_tasks, project_id FROM meetings WHERE id = ? AND user_id = ?")
    .get(id, uid) as { ai_tasks: string | null; project_id: number | null } | undefined;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = loadAiTasks(uid, Number(id));
  if (!m) return badRequest("Встреча не найдена");
  return NextResponse.json({ tasks: m.ai_tasks ? JSON.parse(m.ai_tasks) : [] });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = loadAiTasks(uid, Number(id));
  if (!m) return badRequest("Встреча не найдена");
  try {
    const body = (await req.json()) as { indexes?: number[] };
    const indexes = body.indexes || [];
    const tasks: AiTask[] = m.ai_tasks ? JSON.parse(m.ai_tasks) : [];
    let added = 0;
    for (const i of indexes) {
      const t = tasks[i];
      if (!t || t.added_to_tracker) continue;
      db.prepare(
        `INSERT INTO tasks (user_id, meeting_id, project_id, title, status, priority, deadline, source)
         VALUES (?, ?, ?, ?, 'todo', ?, ?, 'ai')`
      ).run(uid, Number(id), m.project_id, t.title, t.priority, t.deadline);
      t.added_to_tracker = true;
      added++;
    }
    db.prepare("UPDATE meetings SET ai_tasks = ? WHERE id = ?").run(JSON.stringify(tasks), id);
    return NextResponse.json({ ok: true, added });
  } catch (e) {
    return serverError(e);
  }
}
