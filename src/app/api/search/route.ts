import { LEAGUES } from "@/lib/data/leagues";
import { getLeagues, getStandings } from "@/lib/data/queries";
import type { LeagueCode } from "@/lib/data/types";

export interface SearchIndex {
  leagues: Array<{ code: LeagueCode; name: string; country: { el: string; en: string } }>;
  teams: Array<{ code: LeagueCode; league: string; slug: string; name: string; nameEl?: string; fullName?: string; logo?: string; initials: string }>;
}

/**
 * Everything the header search can find: all 57 competitions (from the config)
 * and the teams of the featured ones (from the cached standings, so no extra
 * API requests). The other top flights' teams load only on their own pages.
 */
async function buildIndex(): Promise<SearchIndex> {
  "use cache";
  const leagues = await getLeagues();
  const tables = await Promise.all(leagues.map((l) => getStandings(l.code).catch(() => [])));
  return {
    leagues: LEAGUES.map(({ code, name, country }) => ({ code, name, country })),
    teams: leagues.flatMap((l, i) =>
      tables[i].map(({ team }) => ({
        code: l.code,
        league: l.name,
        slug: team.slug,
        name: team.name,
        nameEl: team.nameEl,
        fullName: team.aliases?.[0],
        logo: team.logo,
        initials: team.initials,
      })),
    ),
  };
}

export async function GET() {
  return Response.json(await buildIndex());
}
