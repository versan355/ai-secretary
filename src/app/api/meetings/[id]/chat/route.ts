import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUid, unauthorized, badRequest, serverError } from "@/lib/api";
import { getOpenAI, OpenAIKeyMissing } from "@/lib/openai";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUid();
  if (!uid) return unauthorized();
  const { id } = await params;
  const m = db
    .prepare("SELECT transcript FROM meetings WHERE id = ? AND user_id = ?")
    .get(Number(id), uid) as { transcript: string | null } | undefined;
  if (!m) return badRequest("Встреча не найдена");
  if (!m.transcript) return badRequest("У встречи пока нет транскрипта");

  try {
    const { question } = (await req.json()) as { question?: string };
    if (!question?.trim()) return badRequest("Введите вопрос");

    const client = getOpenAI(uid);
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "Ты — деловой ассистент. Отвечай на вопросы по транскрипции встречи: кратко (2–5 предложений), по-русски, только на основе транскрипта. Если ответа в транскрипте нет — так и скажи.",
        },
        { role: "user", content: `Транскрипция встречи:\n\n${m.transcript.slice(0, 90000)}` },
        { role: "user", content: `Вопрос: ${question.trim()}` },
      ],
    });
    return NextResponse.json({
      answer: completion.choices[0]?.message?.content?.trim() || "Нет ответа",
    });
  } catch (e) {
    if (e instanceof OpenAIKeyMissing) return badRequest(e.message);
    return serverError(e);
  }
}
