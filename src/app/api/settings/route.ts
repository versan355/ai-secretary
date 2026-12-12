import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";
import { verifyOpenAIKey } from "@/lib/openai";

export async function POST(req: Request) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  try {
    const body = (await req.json()) as {
      openai_key?: string;
      verify?: boolean;
      current_password?: string;
      new_password?: string;
    };

    if (typeof body.openai_key === "string") {
      const key = body.openai_key.trim();
      if (body.verify) {
        if (!key) return badRequest("Введите ключ для проверки");
        const result = await verifyOpenAIKey(key);
        return NextResponse.json(result);
      }
      db.prepare("UPDATE users SET openai_key = ? WHERE id = ?").run(key || null, uid);
      return NextResponse.json({ ok: true, message: key ? "Ключ сохранён" : "Ключ удалён" });
    }

    if (body.current_password !== undefined && body.new_password !== undefined) {
      const user = db
        .prepare("SELECT password_hash FROM users WHERE id = ?")
        .get(uid) as { password_hash: string };
      const ok = await bcrypt.compare(body.current_password || "", user.password_hash);
      if (!ok) return badRequest("Текущий пароль неверный");
      if ((body.new_password || "").length < 6)
        return badRequest("Новый пароль должен быть не короче 6 символов");
      const hash = await bcrypt.hash(body.new_password, 10);
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, uid);
      return NextResponse.json({ ok: true, message: "Пароль изменён" });
    }

    return badRequest("Неизвестное действие");
  } catch (e) {
    return serverError(e);
  }
}
