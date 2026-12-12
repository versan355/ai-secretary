import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { db, userUploadDir } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";
import { processMeetingAudio, processMeetingText } from "@/lib/transcribe";

const AUDIO_EXT = new Set([".mp3", ".m4a", ".wav", ".ogg", ".webm", ".aac", ".flac"]);
const MAX_AUDIO = 500 * 1024 * 1024;
const MAX_TEXT = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  try {
    const form = await req.formData();
    const projectIdRaw = form.get("projectId");
    const projectId =
      typeof projectIdRaw === "string" && projectIdRaw !== "" ? Number(projectIdRaw) : null;
    const titleRaw = form.get("title");
    const customTitle = typeof titleRaw === "string" ? titleRaw.trim().slice(0, 200) : "";
    const file = form.get("file");
    const text = form.get("text");

    if (file && typeof file !== "string") {
      const name = file.name || "audio";
      const ext = path.extname(name).toLowerCase();
      if (!AUDIO_EXT.has(ext))
        return badRequest(
          "Неподдерживаемый формат аудио. Разрешены: MP3, M4A, WAV, OGG, WEBM, AAC, FLAC"
        );
      if (file.size > MAX_AUDIO) return badRequest("Файл больше 500 МБ");

      const fallbackTitle = path.basename(name, ext) || "Новая встреча";
      const info = db
        .prepare(
          `INSERT INTO meetings (user_id, project_id, title, source_type, file_name, file_size, status, status_detail)
           VALUES (?, ?, ?, 'audio', ?, ?, 'processing', 'Загрузка…')`
        )
        .run(uid, projectId, customTitle || fallbackTitle, name, file.size);
      const meetingId = Number(info.lastInsertRowid);

      const savedPath = path.join(userUploadDir(uid), `${meetingId}${ext}`);
      fs.writeFileSync(savedPath, Buffer.from(await file.arrayBuffer()));
      db.prepare("UPDATE meetings SET file_name = ? WHERE id = ?").run(path.basename(savedPath), meetingId);

      void processMeetingAudio(uid, meetingId, savedPath);
      return NextResponse.json({ ok: true, id: meetingId });
    }

    if (typeof text === "string" && text.trim()) {
      const t = text.trim();
      if (t.length > MAX_TEXT) return badRequest("Текст больше 5 МБ");
      const fallbackTitle = "Встреча " + new Date().toLocaleDateString("ru-RU");
      const info = db
        .prepare(
          `INSERT INTO meetings (user_id, project_id, title, source_type, transcript, status, status_detail)
           VALUES (?, ?, ?, 'text', ?, 'processing', 'ИИ анализирует встречу…')`
        )
        .run(uid, projectId, customTitle || fallbackTitle, t);
      const meetingId = Number(info.lastInsertRowid);
      void processMeetingText(meetingId, t);
      return NextResponse.json({ ok: true, id: meetingId });
    }

    return badRequest("Прикрепите аудио-файл или вставьте текст транскрипта");
  } catch (e) {
    return serverError(e);
  }
}
