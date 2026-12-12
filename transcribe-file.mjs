// Транскрипция локального видео/аудио через Whisper с ключом из локальной базы приложения
import fs from "fs";
import os from "os";
import path from "path";
import Database from "better-sqlite3";
import ffmpegPath from "ffmpeg-static";
import { spawnSync } from "child_process";
import OpenAI from "openai";

const [,, inputArg] = process.argv;
if (!inputArg) {
  console.error("Укажите путь к файлу: node transcribe-file.mjs <файл>");
  process.exit(1);
}
const input = inputArg;

let apiKey = "";
if (process.env.OPENAI_KEY_FILE) {
  apiKey = fs.readFileSync(process.env.OPENAI_KEY_FILE, "utf8").trim();
} else {
  const db = new Database(path.join(process.cwd(), "data", "app.db"));
  const row = db.prepare("SELECT openai_key FROM users WHERE openai_key IS NOT NULL").get();
  apiKey = row?.openai_key?.trim() || "";
}
if (!apiKey) {
  console.error("Ключ OpenAI не найден — введите его в Настройках приложения.");
  process.exit(1);
}
const openai = new OpenAI({ apiKey });

console.log("Извлекаю аудио…");
const audioFile = path.join(process.cwd(), "data", "transcribe-tmp.mp3");
const r = spawnSync(ffmpegPath, ["-i", input, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", "-y", audioFile], { encoding: "utf8" });
if (r.status !== 0) {
  console.error("ffmpeg не справился:", (r.stderr || "").slice(-400));
  process.exit(1);
}
const mb = fs.statSync(audioFile).size / 1048576;
console.log(`Аудио готово: ${mb.toFixed(1)} МБ`);

console.log("Отправляю на Whisper…");
const res = await openai.audio.transcriptions.create({
  model: "whisper-1",
  language: "ru",
  file: fs.createReadStream(audioFile),
});

let out = input.replace(/\.[^.]+$/, "") + " — транскрипт.txt";
try {
  fs.writeFileSync(out, res.text.trim(), "utf8");
} catch {
  out = path.join(os.homedir(), "Desktop", path.basename(out));
  fs.writeFileSync(out, res.text.trim(), "utf8");
}
fs.rmSync(audioFile, { force: true });
console.log("Готово! Транскрипт сохранён:", out);
console.log("Символов:", res.text.trim().length);
