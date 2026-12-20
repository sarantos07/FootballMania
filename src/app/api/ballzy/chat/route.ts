import { chat, type ChatMessage } from "@/lib/ai/ballzy";
import { hasGeminiKey, isLimit } from "@/lib/ai/gemini";
import { isLang } from "@/lib/i18n";

/** Most recent messages sent to Gemini: older ones only slow the answer down. */
const HISTORY = 12;

/** Ballzy's chat: { lang, messages } in, { text, general } or { error } out. */
export async function POST(request: Request) {
  if (!hasGeminiKey()) return Response.json({ error: "unavailable" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { lang?: string; messages?: ChatMessage[] } | null;
  const lang = body?.lang ?? "";
  const messages = (body?.messages ?? [])
    .filter((m) => (m?.role === "user" || m?.role === "model") && typeof m.text === "string" && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.slice(0, 1000) }))
    .slice(-HISTORY);
  if (!isLang(lang) || messages.at(-1)?.role !== "user") return Response.json({ error: "bad request" }, { status: 400 });
  // Gemini wants the conversation to start with the user.
  while (messages[0]?.role === "model") messages.shift();
  try {
    return Response.json(await chat(lang, messages));
  } catch (error) {
    if (isLimit(error)) return Response.json({ error: "limit" }, { status: 429 });
    console.error("[ballzy] chat failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
