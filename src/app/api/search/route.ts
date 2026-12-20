import { LEAGUES } from "@/lib/data/leagues";
import { getLeagues, getStandings, sameClubName, sameTeam } from "@/lib/data/queries";
import type { LeagueCode, Team } from "@/lib/data/types";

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
  // One result per club, leagues first (getLeagues lists them before the UEFA
  // competitions): its profile covers every competition it plays in.
  const kept: Array<{ code: LeagueCode; league: string; team: Team }> = [];
  leagues.forEach((l, i) => {
    for (const { team } of tables[i]) {
      if (!kept.some((k) => sameTeam(k.team, team) || sameClubName(k.team, team))) kept.push({ code: l.code, league: l.name, team });
    }
  });
  return {
    leagues: LEAGUES.map(({ code, name, country }) => ({ code, name, country })),
    teams: kept.map(({ code, league, team }) => ({
      code,
      league,
      slug: team.slug,
      name: team.name,
      nameEl: team.nameEl,
      fullName: team.aliases?.[0],
      logo: team.logo,
      initials: team.initials,
    })),
  };
}

export async function GET() {
  return Response.json(await buildIndex());
}
