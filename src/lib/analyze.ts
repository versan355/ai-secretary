import { db } from "./db";
import { getOpenAI, OpenAIKeyMissing } from "./openai";

const SYSTEM_PROMPT = `Ты — деловой ассистент, который анализирует транскрипции рабочих встреч на русском языке.
Тебе дана транскрипция встречи. Проанализируй её и верни СТРОГО валидный JSON вида:

{
  "title": "короткое название встречи, до 10 слов, по существу",
  "summary": "краткое содержание встречи: 3–6 предложений, только факты, цифры, имена и договорённости, без воды",
  "decisions": ["решение 1", "решение 2"],
  "tasks": [
    { "title": "конкретное действие в инфинитиве", "priority": "high" | "medium" | "low", "deadline": "YYYY-MM-DD" | null }
  ],
  "participants": ["имя 1", "имя 2"]
}

Правила:
- В «decisions» — 0–5 ключевых решений, принятых на встрече.
- В «tasks» — 0–8 конкретных поручений и действий, которые вытекают из разговора. Не выдумывай задачи, которых нет в тексте.
- «deadline» ставь только если дата явно прозвучала или её можно однозначно вычислить из контекста встречи; иначе null.
- «participants» — имена спикеров/участников, если они определимы; иначе пустой массив.
- Если текст не является содержательной встречей — верни пустые массивы и нейтральный summary.
Не оборачивай JSON в markdown-блоки.`;

interface Analysis {
  title: string;
  summary: string;
  decisions: string[];
  tasks: { title: string; priority: string; deadline: string | null }[];
  participants: string[];
}

const VALID_PRIORITY = new Set(["high", "medium", "low"]);

export async function analyzeTranscript(meetingId: number, transcript: string) {
  const meeting = db
    .prepare("SELECT user_id FROM meetings WHERE id = ?")
    .get(meetingId) as { user_id: number } | undefined;
  if (!meeting) throw new Error("Встреча не найдена");

  const client = getOpenAI(meeting.user_id);
  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.3,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Транскрипция встречи:\n\n${transcript.slice(0, 90000)}` },
    ],
  });

  const raw = completion.choices[0]?.message?.content || "{}";
  let a: Analysis;
  try {
    a = JSON.parse(raw) as Analysis;
  } catch {
    throw new Error("ИИ вернул ответ в неверном формате, попробуйте повторить обработку");
  }

  const decisions = Array.isArray(a.decisions) ? a.decisions.filter((d) => typeof d === "string") : [];
  const tasks = Array.isArray(a.tasks)
    ? a.tasks
        .filter((t) => t && typeof t.title === "string")
        .slice(0, 8)
        .map((t) => ({
          title: t.title,
          priority: VALID_PRIORITY.has(t.priority) ? t.priority : "medium",
          deadline: typeof t.deadline === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.deadline) ? t.deadline : null,
          added_to_tracker: false,
        }))
    : [];
  const participants = Array.isArray(a.participants)
    ? a.participants.filter((p) => typeof p === "string").slice(0, 10)
    : [];

  db.prepare(
    `UPDATE meetings SET
       title = ?, summary = ?, decisions = ?, ai_tasks = ?, participants = ?
     WHERE id = ?`
  ).run(
    (a.title || "Встреча").slice(0, 200),
    a.summary || "",
    JSON.stringify(decisions),
    JSON.stringify(tasks),
    JSON.stringify(participants),
    meetingId
  );
}

export { OpenAIKeyMissing };
