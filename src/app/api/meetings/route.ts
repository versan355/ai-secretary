import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized } from "@/lib/api";

export async function GET(req: Request) {
  const uid = await getUid();
  if (!uid) return unauthorized();

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const projectId = url.searchParams.get("projectId");

  let sql = `
    SELECT m.id, m.title, m.status, m.status_detail, m.created_at, m.source_type,
           m.file_duration, m.summary, m.participants, m.project_id, p.name AS project_name
    FROM meetings m LEFT JOIN projects p ON p.id = m.project_id
    WHERE m.user_id = ?`;
  const args: (string | number)[] = [uid];
  if (q) {
    sql += " AND m.title LIKE ?";
    args.push(`%${q}%`);
  }
  if (projectId) {
    sql += " AND m.project_id = ?";
    args.push(Number(projectId));
  }
  sql += " ORDER BY m.created_at DESC, m.id DESC";

  const items = db.prepare(sql).all(...args) as {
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
  }[];

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const stats = {
    meetings_month: (
      db
        .prepare(
          `SELECT COUNT(*) AS c FROM meetings WHERE user_id = ? AND strftime('%Y-%m', created_at) = ?`
        )
        .get(uid, monthPrefix) as { c: number }
    ).c,
    hours_total: (
      db
        .prepare(
          `SELECT COALESCE(SUM(file_duration), 0) AS s FROM meetings WHERE user_id = ? AND source_type = 'audio'`
        )
        .get(uid) as { s: number }
    ).s,
    tasks_total: (
      db.prepare(`SELECT COUNT(*) AS c FROM tasks WHERE user_id = ?`).get(uid) as { c: number }
    ).c,
    projects_total: (
      db.prepare(`SELECT COUNT(*) AS c FROM projects WHERE user_id = ?`).get(uid) as { c: number }
    ).c,
  };

  return NextResponse.json({ items, stats });
}
