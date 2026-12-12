import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";

function findMeeting(uid: number, id: number) {
  return db
    .prepare(
      `SELECT m.*, p.name AS project_name FROM meetings m
       LEFT JOIN projects p ON p.id = m.project_id
       WHERE m.id = ? AND m.user_id = ?`
    )
    .get(id, uid) as Record<string, unknown> | undefined;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = findMeeting(uid, Number(id));
  if (!m) return badRequest("Встреча не найдена");
  return NextResponse.json({
    ...m,
    decisions: m.decisions ? JSON.parse(m.decisions as string) : [],
    ai_tasks: m.ai_tasks ? JSON.parse(m.ai_tasks as string) : [],
    participants: m.participants ? JSON.parse(m.participants as string) : [],
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = findMeeting(uid, Number(id));
  if (!m) return badRequest("Встреча не найдена");
  try {
    const body = (await req.json()) as { title?: string; projectId?: number | null };
    if (typeof body.title === "string" && body.title.trim()) {
      db.prepare("UPDATE meetings SET title = ? WHERE id = ?").run(body.title.trim().slice(0, 200), id);
    }
    if (body.projectId !== undefined) {
      db.prepare("UPDATE meetings SET project_id = ? WHERE id = ?").run(
        body.projectId === null ? null : Number(body.projectId),
        id
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = findMeeting(uid, Number(id));
  if (!m) return badRequest("Встреча не найдена");
  try {
    db.prepare("UPDATE tasks SET meeting_id = NULL WHERE meeting_id = ?").run(id);
    db.prepare("DELETE FROM meetings WHERE id = ? AND user_id = ?").run(id, uid);

    if (m.source_type === "audio" && m.file_name) {
      const dir = path.join(process.cwd(), "uploads", String(uid));
      for (const f of fs.readdirSync(dir)) {
        if (f.startsWith(String(id) + ".") || f.includes("chunks_" + id)) {
          fs.rmSync(path.join(dir, f), { recursive: true, force: true });
        }
      }
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}
