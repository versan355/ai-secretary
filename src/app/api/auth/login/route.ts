import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { badRequest, serverError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const { email, password } = (await req.json()) as { email?: string; password?: string };
    const normEmail = (email || "").trim().toLowerCase();
    const user = db
      .prepare("SELECT id, email, password_hash FROM users WHERE email = ?")
      .get(normEmail) as { id: number; email: string; password_hash: string } | undefined;
    if (!user) return badRequest("Неверный e-mail или пароль");

    const ok = await bcrypt.compare(password || "", user.password_hash);
    if (!ok) return badRequest("Неверный e-mail или пароль");

    const session = await getSession();
    session.userId = user.id;
    session.email = user.email;
    await session.save();

    return NextResponse.json({ ok: true, email: user.email });
  } catch (e) {
    return serverError(e);
  }
}
