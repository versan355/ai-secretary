import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";

export async function GET() {
  const uid = await getUid();
  if (!uid) return unauthorized();
  try {
    const items = db
      .prepare(
        `SELECT t.*, m.title AS meeting_title FROM tasks t
         LEFT JOIN meetings m ON m.id = t.meeting_id
         WHERE t.user_id = ? ORDER BY t.created_at DESC, t.id DESC`
      )
      .all(uid) as {
      id: number;
      meeting_id: number | null;
      project_id: number | null;
      title: string;
      status: string;
      priority: string;
      deadline: string | null;
      source: string;
      created_at: string;
      completed_at: string | null;
      meeting_title: string | null;
    }[];
    return NextResponse.json({ items });
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(req: Request) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  try {
    const body = (await req.json()) as {
      title?: string;
      project_id?: number | null;
      deadline?: string | null;
      priority?: string;
      meeting_id?: number | null;
    };
    if (!body.title?.trim()) return badRequest("Введите название задачи");
    const info = db
      .prepare(
        `INSERT INTO tasks (user_id, meeting_id, project_id, title, priority, deadline, source)
         VALUES (?, ?, ?, ?, ?, ?, 'manual')`
      )
      .run(
        uid,
        body.meeting_id ?? null,
        body.project_id ?? null,
        body.title.trim().slice(0, 300),
        ["high", "medium", "low"].includes(body.priority || "") ? body.priority : "medium",
        body.deadline || null
      );
    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) });
  } catch (e) {
    return serverError(e);
  }
}
