import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import ffmpegPath from "ffmpeg-static";
import { db, userUploadDir } from "./db";
import { getOpenAI, OpenAIKeyMissing } from "./openai";

const CHUNK_SECONDS = 600;
const MAX_DIRECT_BYTES = 24 * 1024 * 1024;

function run(args: string[], cwd?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath as string, args, { cwd });
    let stderr = "";
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(stderr.slice(-800)))));
    proc.on("error", reject);
  });
}

function probeDurationSeconds(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath as string, ["-i", filePath]);
    let stderr = "";
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("close", () => {
      const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (m) {
        resolve(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
      } else {
        resolve(0);
      }
    });
    proc.on("error", () => resolve(0));
  });
}

export function setStatus(id: number, status: string, detail?: string | null) {
  db.prepare("UPDATE meetings SET status = ?, status_detail = ? WHERE id = ?").run(
    status,
    detail ?? null,
    id
  );
}

export function setError(id: number, message: string) {
  db.prepare("UPDATE meetings SET status = 'error', status_detail = ? WHERE id = ?").run(
    message.slice(0, 500),
    id
  );
}

/** Полный пайплайн: аудио → чанки → Whisper → склейка → анализ. Ошибки не бросаются наружу. */
export async function processMeetingAudio(userId: number, meetingId: number, filePath: string) {
  try {
    setStatus(meetingId, "transcribing", "Подготовка аудио…");
    const duration = await probeDurationSeconds(filePath);
    db.prepare("UPDATE meetings SET file_duration = ? WHERE id = ?").run(
      Math.round(duration),
      meetingId
    );

    const stat = fs.statSync(filePath);
    const dir = userUploadDir(userId);
    const chunkDir = path.join(dir, `chunks_${meetingId}`);
    fs.mkdirSync(chunkDir, { recursive: true });

    let chunkFiles: string[] = [];
    if (stat.size <= MAX_DIRECT_BYTES) {
      chunkFiles = [filePath];
    } else {
      setStatus(meetingId, "transcribing", "Длинная запись — режем на части…");
      await run([
        "-i",
        filePath,
        "-f",
        "segment",
        "-segment_time",
        String(CHUNK_SECONDS),
        "-ac",
        "1",
        "-ar",
        "16000",
        "-b:a",
        "64k",
        path.join(chunkDir, "chunk%04d.mp3"),
      ]);
      chunkFiles = fs
        .readdirSync(chunkDir)
        .filter((f) => f.endsWith(".mp3"))
        .sort()
        .map((f) => path.join(chunkDir, f));
    }

    const client = getOpenAI(userId);
    const parts: string[] = [];
    for (let i = 0; i < chunkFiles.length; i++) {
      setStatus(meetingId, "transcribing", `Транскрибация ${i + 1}/${chunkFiles.length}…`);
      const res = await client.audio.transcriptions.create({
        model: "whisper-1",
        language: "ru",
        file: fs.createReadStream(chunkFiles[i]) as unknown as File,
      });
      parts.push(res.text.trim());
    }

    if (chunkDir !== filePath) {
      fs.rmSync(chunkDir, { recursive: true, force: true });
    }

    const transcript = parts.join("\n");
    db.prepare("UPDATE meetings SET transcript = ? WHERE id = ?").run(transcript, meetingId);
    setStatus(meetingId, "analyzing", "ИИ анализирует встречу…");

    const { analyzeTranscript } = await import("./analyze");
    await analyzeTranscript(meetingId, transcript);

    setStatus(meetingId, "ready", null);
  } catch (e: unknown) {
    const msg =
      e instanceof OpenAIKeyMissing
        ? e.message
        : `Ошибка обработки: ${e instanceof Error ? e.message.slice(0, 300) : String(e)}`;
    setError(meetingId, msg);
  }
}

/** Анализ для встречи, загруженной текстом. */
export async function processMeetingText(meetingId: number, transcript: string) {
  try {
    setStatus(meetingId, "analyzing", "ИИ анализирует встречу…");
    const { analyzeTranscript } = await import("./analyze");
    await analyzeTranscript(meetingId, transcript);
    setStatus(meetingId, "ready", null);
  } catch (e: unknown) {
    const msg =
      e instanceof OpenAIKeyMissing
        ? e.message
        : `Ошибка анализа: ${e instanceof Error ? e.message.slice(0, 300) : String(e)}`;
    setError(meetingId, msg);
  }
}
