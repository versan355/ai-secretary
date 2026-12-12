import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  try {
    const body = (await req.json()) as {
      title?: string;
      status?: string;
      priority?: string;
      deadline?: string | null;
      project_id?: number | null;
    };

    const current = db
      .prepare("SELECT status FROM tasks WHERE id = ? AND user_id = ?")
      .get(id, uid) as { status: string } | undefined;
    if (!current) return badRequest("Задача не найдена");

    const updates: string[] = [];
    const args: (string | number | null)[] = [];

    if (typeof body.title === "string" && body.title.trim()) {
      updates.push("title = ?");
      args.push(body.title.trim().slice(0, 300));
    }
    if (body.status && ["todo", "in_progress", "done"].includes(body.status)) {
      updates.push("status = ?");
      args.push(body.status);
      if (body.status === "done") {
        updates.push("completed_at = datetime('now')");
      } else if (current.status === "done") {
        updates.push("completed_at = NULL");
      }
    }
    if (body.priority && ["high", "medium", "low"].includes(body.priority)) {
      updates.push("priority = ?");
      args.push(body.priority);
    }
    if (body.deadline !== undefined) {
      updates.push("deadline = ?");
      args.push(body.deadline || null);
    }
    if (body.project_id !== undefined) {
      updates.push("project_id = ?");
      args.push(body.project_id === null ? null : Number(body.project_id));
    }

    if (!updates.length) return NextResponse.json({ ok: true });
    args.push(id, uid);
    db.prepare(`UPDATE tasks SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`).run(...args);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  try {
    db.prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?").run(id, uid);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}
