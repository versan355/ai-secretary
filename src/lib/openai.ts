import OpenAI from "openai";
import { db } from "./db";

export function getOpenAI(userId: number): OpenAI {
  const row = db.prepare("SELECT openai_key FROM users WHERE id = ?").get(userId) as
    | { openai_key: string | null }
    | undefined;
  const key = row?.openai_key?.trim();
  if (!key) {
    throw new OpenAIKeyMissing();
  }
  return new OpenAI({ apiKey: key });
}

export class OpenAIKeyMissing extends Error {
  constructor() {
    super("Ключ OpenAI не задан. Укажите его в разделе «Настройки».");
  }
}

export async function verifyOpenAIKey(key: string): Promise<{ ok: boolean; message: string }> {
  try {
    const client = new OpenAI({ apiKey: key });
    await client.models.list();
    return { ok: true, message: "Ключ работает" };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, message: `Ключ не работает: ${msg}` };
  }
}
