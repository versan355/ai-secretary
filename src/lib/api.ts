import { NextResponse } from "next/server";
import { getSession } from "./session";

export async function getUid(): Promise<number | null> {
  const s = await getSession();
  return s.userId ?? null;
}

export function unauthorized() {
  return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function serverError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return NextResponse.json({ error: msg.slice(0, 300) }, { status: 500 });
}
