import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";

export async function GET() {
  const uid = await getUid();
  if (!uid) return unauthorized();
  try {
    const items = db
      .prepare(
        `SELECT p.id, p.name, p.created_at,
                (SELECT COUNT(*) FROM meetings m WHERE m.project_id = p.id) AS meetings_count,
                (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'done') AS open_tasks_count
         FROM projects p WHERE p.user_id = ? ORDER BY p.created_at DESC`
      )
      .all(uid);
    return NextResponse.json({ items });
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(req: Request) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  try {
    const { name } = (await req.json()) as { name?: string };
    if (!name?.trim()) return badRequest("Введите название проекта");
    const info = db
      .prepare("INSERT INTO projects (user_id, name) VALUES (?, ?)")
      .run(uid, name.trim().slice(0, 100));
    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) });
  } catch (e) {
    return serverError(e);
  }
}
