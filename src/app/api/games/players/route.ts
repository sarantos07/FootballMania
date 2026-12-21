import type { NextRequest } from "next/server";
import { gamePlayers } from "@/lib/games/players";
import { isLang } from "@/lib/i18n";

/** Players for "Guess the player", loaded per visit: at build time the squads' API limit would leave it empty. */
export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang") ?? "";
  if (!isLang(lang)) return Response.json([], { status: 400 });
  return Response.json(await gamePlayers(lang));
}
