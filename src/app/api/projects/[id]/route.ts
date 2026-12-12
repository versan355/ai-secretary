import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  try {
    const { name } = (await req.json()) as { name?: string };
    if (!name?.trim()) return badRequest("Введите название проекта");
    const info = db
      .prepare("UPDATE projects SET name = ? WHERE id = ? AND user_id = ?")
      .run(name.trim().slice(0, 100), id, uid);
    if (info.changes === 0) return badRequest("Проект не найден");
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
    db.prepare("UPDATE meetings SET project_id = NULL WHERE project_id = ? AND user_id = ?").run(
      id,
      uid
    );
    db.prepare("UPDATE tasks SET project_id = NULL WHERE project_id = ? AND user_id = ?").run(
      id,
      uid
    );
    db.prepare("DELETE FROM projects WHERE id = ? AND user_id = ?").run(id, uid);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}
