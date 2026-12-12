import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest } from "@/lib/api";

const MIME: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".webm": "audio/webm",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
};

function findAudioPath(uid: number, id: number): string | null {
  const m = db
    .prepare("SELECT source_type, file_name FROM meetings WHERE id = ? AND user_id = ?")
    .get(id, uid) as { source_type: string; file_name: string | null } | undefined;
  if (!m || m.source_type !== "audio" || !m.file_name) return null;
  const dir = path.join(process.cwd(), "uploads", String(uid));
  const found = fs
    .readdirSync(dir)
    .find((f) => f.startsWith(String(id) + ".") && MIME[path.extname(f).toLowerCase()]);
  return found ? path.join(dir, found) : null;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const p = findAudioPath(uid, Number(id));
  if (!p) return badRequest("Аудио не найдено");

  const stat = fs.statSync(p);
  const type = MIME[path.extname(p).toLowerCase()];
  const range = req.headers.get("range");

  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    const start = m && m[1] ? Number(m[1]) : 0;
    const end = m && m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
    const stream = fs.createReadStream(p, { start, end });
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers: {
        "Content-Type": type,
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  const stream = fs.createReadStream(p);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Content-Length": String(stat.size),
    },
  });
}
