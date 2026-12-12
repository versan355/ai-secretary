import { NextResponse } from "next/server";
import { getUid, unauthorized } from "@/lib/api";
import { db } from "@/lib/db";

export async function GET() {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const user = db
    .prepare("SELECT id, email, created_at FROM users WHERE id = ?")
    .get(uid) as { id: number; email: string; created_at: string } | undefined;
  if (!user) return unauthorized();
  const settings = db.prepare("SELECT openai_key FROM users WHERE id = ?").get(uid) as {
    openai_key: string | null;
  };
  return NextResponse.json({
    id: user.id,
    email: user.email,
    created_at: user.created_at,
    has_openai_key: Boolean(settings.openai_key?.trim()),
    openai_key_masked: settings.openai_key?.trim()
      ? `sk-…${settings.openai_key.trim().slice(-4)}`
      : null,
  });
}
