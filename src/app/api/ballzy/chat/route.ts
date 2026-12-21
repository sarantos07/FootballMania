import { chat, type ChatMessage } from "@/lib/ai/ballzy";
import { hasGeminiKey, isLimit } from "@/lib/ai/gemini";
import { GAMES } from "@/lib/games/catalog";
import type { Records } from "@/lib/games/records";
import { isLang } from "@/lib/i18n";

/** Most recent messages sent to Gemini: older ones only slow the answer down. */
const HISTORY = 12;

/** The player's game records, as the browser sent them: known games and possible scores only. */
function cleanRecords(input: unknown): Records {
  const out: Records = {};
  if (!input || typeof input !== "object") return out;
  for (const game of GAMES) {
    const value = (input as Record<string, unknown>)[game.id];
    const max = "max" in game ? game.max : 100_000;
    if (typeof value === "number" && Number.isInteger(value) && value > 0 && value <= max) out[game.id] = value;
  }
  return out;
}

/** Ballzy's chat: { lang, messages, records } in, { text, general } or { error } out. */
export async function POST(request: Request) {
  if (!hasGeminiKey()) return Response.json({ error: "unavailable" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { lang?: string; messages?: ChatMessage[]; records?: unknown } | null;
  const lang = body?.lang ?? "";
  const messages = (body?.messages ?? [])
    .filter((m) => (m?.role === "user" || m?.role === "model") && typeof m.text === "string" && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.slice(0, 1000) }))
    .slice(-HISTORY);
  if (!isLang(lang) || messages.at(-1)?.role !== "user") return Response.json({ error: "bad request" }, { status: 400 });
  // Gemini wants the conversation to start with the user.
  while (messages[0]?.role === "model") messages.shift();
  try {
    return Response.json(await chat(lang, messages, cleanRecords(body?.records)));
  } catch (error) {
    if (isLimit(error)) return Response.json({ error: "limit" }, { status: 429 });
    console.error("[ballzy] chat failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
