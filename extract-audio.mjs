// Извлечение аудиодорожки из видео: node extract-audio.mjs <видео> <выход.mp3>
import fs from "fs";
import ffmpegPath from "ffmpeg-static";
import { spawnSync } from "child_process";

const [,, input, output] = process.argv;
if (!input || !output) {
  console.error("Использование: node extract-audio.mjs <видео> <выход.mp3>");
  process.exit(1);
}

const r = spawnSync(ffmpegPath, ["-i", input, "-vn", "-b:a", "128k", "-y", output], { encoding: "utf8" });
if (r.status !== 0) {
  console.error("ffmpeg не справился:", (r.stderr || "").slice(-300));
  process.exit(1);
}
console.log("Готово:", output, Math.round(fs.statSync(output).size / 1048576 * 10) / 10, "МБ");
