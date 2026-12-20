import { analysis } from "@/lib/ai/ballzy";
import { hasGeminiKey, isLimit } from "@/lib/ai/gemini";
import { isLeagueCode } from "@/lib/data/leagues";
import { isLang } from "@/lib/i18n";

/** A team's analysis by Ballzy: ?code=ENG&slug=arsenal&lang=el → { text } or { error }. */
export async function GET(request: Request) {
  if (!hasGeminiKey()) return Response.json({ error: "unavailable" }, { status: 503 });
  const q = new URL(request.url).searchParams;
  const code = (q.get("code") ?? "").toUpperCase();
  const slug = q.get("slug") ?? "";
  const lang = q.get("lang") ?? "";
  if (!isLeagueCode(code) || !isLang(lang) || !slug) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    const text = await analysis(code, slug, lang);
    return text ? Response.json({ text }) : Response.json({ error: "not found" }, { status: 404 });
  } catch (error) {
    if (isLimit(error)) return Response.json({ error: "limit" }, { status: 429 });
    console.error("[ballzy] analysis failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
