import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const { email, password } = (await req.json()) as { email?: string; password?: string };
    const normEmail = (email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normEmail)) return badRequest("Введите корректный e-mail");
    if (!password || password.length < 6)
      return badRequest("Пароль должен быть не короче 6 символов");

    const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(normEmail);
    if (exists) return badRequest("Пользователь с таким e-mail уже зарегистрирован");

    const hash = await bcrypt.hash(password, 10);
    const info = db
      .prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)")
      .run(normEmail, hash);

    const session = await getSession();
    session.userId = Number(info.lastInsertRowid);
    session.email = normEmail;
    await session.save();

    return NextResponse.json({ ok: true, email: normEmail });
  } catch (e) {
    return serverError(e);
  }
}
