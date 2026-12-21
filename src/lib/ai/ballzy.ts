import { cacheLife } from "next/cache";
import type { LeagueCode } from "@/lib/data/types";
import { GAMES, formatScore, type GameId } from "@/lib/games/catalog";
import type { Records } from "@/lib/games/records";
import { t, type Lang } from "@/lib/i18n";
import { generate, textOf, type Content } from "./gemini";
import { TOOLS, runTool } from "./tools";

/** Marks an answer that used general knowledge; stripped and shown as a note. */
const GENERAL = "[[general]]";
/** Tool rounds per question: each is one Gemini request from the free quota. */
const MAX_STEPS = 5;

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
}

function persona(lang: Lang): string {
  return [
    "You are Ballzy, the pixel-art football mascot of footballmania, a website with European football standings.",
    `Answer in ${lang === "el" ? "Greek" : "English"}, briefly (at most 4 short sentences or a short list), in a playful, friendly tone, but with exact facts and numbers.`,
    `Today is ${today()}.`,
  ].join(" ");
}

const CHAT_RULES = [
  "Use the tools for anything about tables, teams, matches and the UEFA competitions: never guess numbers, dates or results the tools can give you.",
  "The 44 non-featured leagues cost scarce API requests: look them up only when the user explicitly asks about one of them or one of its teams.",
  "When you mention a team or a competition the tools returned, write it as a markdown link with the url the tool gave, e.g. [Arsenal](/el/league/eng/arsenal). Use only those urls, never invent one.",
  "If a tool says sampleData: true, say briefly, in the language of your answer, that the numbers are sample data.",
  "For any question about a player (his club, position, a transfer), call find_player first. If it finds him, answer from its result. If it doesn't, say clearly that you have no current data about this player and that anything you recall may be out of date (transfers happen every season).",
  `You may also answer from general football knowledge (history, records, rules). If any part of your answer does not come from the tools, end the answer with a separate last line containing exactly ${GENERAL}`,
].join(" ");

/** What a record counts, for the games without a maximum score. */
const UNITS: Partial<Record<GameId, string>> = {
  higher: "right answers in a row",
  penalty: "shootouts won in a row",
  juggle: "keepy-uppies",
};

function recordsRule(records: Records, lang: Lang): string {
  const lines = GAMES.map(({ id }) => {
    const record = records[id];
    return `${t(lang).games.list[id].name}: ${record ? `${formatScore(id, record)} ${UNITS[id] ?? "points"}` : "no record yet"}`;
  });
  return [
    `The user's personal best in this site's mini-games (/${lang}/games): ${lines.join("; ")}.`,
    `Use these when they ask about their records or the games, and feel free to tease them playfully; don't bring them up otherwise. They need no tool and no ${GENERAL} line.`,
  ].join(" ");
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
}

/** Answers the last user message, looking data up with the tools. */
export async function chat(lang: Lang, history: ChatMessage[], records: Records): Promise<{ text: string; general: boolean }> {
  const contents: Content[] = history.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
  const system = `${persona(lang)} ${CHAT_RULES} ${recordsRule(records, lang)}`;
  let missedPlayer = false;
  for (let step = 0; step < MAX_STEPS; step++) {
    const answer = await generate({ system, contents, tools: TOOLS });
    contents.push(answer);
    const calls = answer.parts.filter((p) => p.functionCall).map((p) => p.functionCall!);
    if (!calls.length) {
      const text = textOf(answer);
      // A player not in the squads can only be answered from memory: always flag it.
      const general = text.includes(GENERAL) || missedPlayer;
      return { text: text.replaceAll(GENERAL, "").trim(), general };
    }
    const results = await Promise.all(calls.map((c) => runTool(c.name, c.args ?? {}, lang)));
    calls.forEach((c, i) => {
      const r = results[i] as { found?: unknown[] };
      if (c.name === "find_player" && Array.isArray(r?.found) && !r.found.length) missedPlayer = true;
    });
    contents.push({
      role: "user",
      parts: calls.map((c, i) => ({ functionResponse: { name: c.name, ...(c.id ? { id: c.id } : {}), response: { result: results[i] } } })),
    });
  }
  throw new Error("[ballzy] too many tool rounds");
}

/**
 * A short analysis of a team, written on request and kept for 6 hours per
 * team and language. A failure (e.g. the daily limit) throws and isn't cached.
 */
export async function analysis(code: LeagueCode, slug: string, lang: Lang): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 6 * 3600, expire: 6 * 3600 });
  const profile = await runTool("get_team_profile", { code, slug }, lang);
  if (profile && typeof profile === "object" && "error" in profile) return null;
  const answer = await generate({
    system: persona(lang),
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "Write a 3-4 sentence analysis of this team, using only the data below: its recent form, its position and what it is fighting for,",
              "its European campaign if it has one, and its next match. Start directly with the analysis (no greeting). Plain text, no links, no lists, no heading.",
              "If sampleData is true, mention briefly, in the language of your answer, that the numbers are sample data.",
              "",
              JSON.stringify(profile),
            ].join("\n"),
          },
        ],
      },
    ],
  });
  return textOf(answer) || null;
}
