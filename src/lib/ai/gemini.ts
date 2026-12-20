/**
 * Gemini API (https://ai.google.dev), called over REST without an SDK.
 *
 * The key (GEMINI_API_KEY) stays on the server. On the free tier, with no
 * billing account, nothing is ever charged: past the daily limit the API
 * answers 429, shown to the user as "come back tomorrow".
 */

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export interface Part {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; id?: string; response: Record<string, unknown> };
  /** Returned with function calls; must be sent back unchanged. */
  thoughtSignature?: string;
}

export interface Content {
  role: "user" | "model";
  parts: Part[];
}

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters?: { type: "object"; properties: Record<string, { type: string; description?: string }>; required?: string[] };
}

const LIMIT = "[gemini] rate limit";

/** The daily (or per-minute) free limit was reached. */
export class LimitError extends Error {
  constructor() {
    super(LIMIT);
  }
}

/** Also true for a LimitError re-thrown by the cache layer as a plain Error. */
export function isLimit(error: unknown): boolean {
  return error instanceof Error && error.message.includes(LIMIT);
}

export async function generate(request: {
  system: string;
  contents: Content[];
  tools?: FunctionDeclaration[];
}): Promise<Content> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const res = await fetch(`${BASE_URL}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: request.system }] },
      contents: request.contents,
      ...(request.tools ? { tools: [{ functionDeclarations: request.tools }] } : {}),
      generationConfig: { temperature: 0.4 },
    }),
  });
  if (res.status === 429) throw new LimitError();
  if (!res.ok) throw new Error(`[gemini] ${res.status} ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { candidates?: Array<{ content?: Content }> };
  const content = json.candidates?.[0]?.content;
  if (!content?.parts?.length) throw new Error("[gemini] empty answer");
  return { role: "model", parts: content.parts };
}

/** The text parts of an answer. */
export function textOf(content: Content): string {
  return content.parts
    .map((p) => p.text ?? "")
    .join("")
    .trim();
}
