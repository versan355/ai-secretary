// Тест аудио: загрузка MP3 → статус → стриминг с Range → доступ без сессии
const BASE = "http://localhost:3300";
const email = `audiotest${Date.now() % 100000}@secretar.local`;

let r = await fetch(BASE + "/api/auth/register", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password: "parol123" }),
});
console.log("register:", r.status);
const cookies = r.headers.getSetCookie().map(c => c.split(";")[0]);
const cookieHeader = { cookie: cookies.join("; ") };

const fs = await import("fs");
const buf = fs.readFileSync(new URL("./test.mp3", import.meta.url));
const fd = new FormData();
fd.append("file", new Blob([buf], { type: "audio/mpeg" }), "test.mp3");
fd.append("title", "Audio test");
r = await fetch(BASE + "/api/upload", { method: "POST", body: fd, headers: cookieHeader });
const data = await r.json();
console.log("upload:", r.status, "meeting id =", data.id);

await new Promise((s) => setTimeout(s, 3000));
r = await fetch(`${BASE}/api/meetings/${data.id}`, { headers: cookieHeader });
const m = await r.json();
console.log("status:", m.status, "| detail:", m.status_detail);
console.log("файл:", m.file_name, m.file_size, "байт");

r = await fetch(`${BASE}/api/meetings/${data.id}/audio`, {
  headers: { ...cookieHeader, range: "bytes=0-100" },
});
console.log("audio+range:", r.status, r.headers.get("content-type"), r.headers.get("content-range") || "-");

r = await fetch(`${BASE}/api/meetings/${data.id}/audio`);
console.log("audio без сессии (ждём 401):", r.status);

r = await fetch(`${BASE}/api/meetings/${data.id}/export`, { headers: cookieHeader });
const md = await r.text();
console.log("export:", r.status, "|", md.split("\n")[0]);
