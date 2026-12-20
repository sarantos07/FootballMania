import { FEATURED_CODES, type LeagueCode } from "@/lib/data";
import { getLeague, getStandings } from "@/lib/data/queries";
import { teamName, type Lang } from "@/lib/i18n";

export interface GameTeam {
  name: string;
  logo?: string;
  initials: string;
  position: number;
  points: number;
  goalsFor: number;
  won: number;
}

export interface GameLeague {
  code: LeagueCode;
  name: string;
  teams: GameTeam[];
}

/** The 13 featured competitions' tables, trimmed to what the games need (already cached: no new requests). */
export async function gameLeagues(lang: Lang): Promise<GameLeague[]> {
  const leagues = await Promise.all(
    FEATURED_CODES.map(async (code): Promise<GameLeague | null> => {
      try {
        const [league, rows] = await Promise.all([getLeague(code), getStandings(code)]);
        if (!league || rows.length < 4) return null;
        const teams = rows
          .filter((r) => r.played > 0)
          .map((r) => ({
            name: teamName(r.team, lang),
            logo: r.team.logo,
            initials: r.team.initials,
            position: r.position,
            points: r.points,
            goalsFor: r.goalsFor,
            won: r.won,
          }));
        return teams.length >= 4 ? { code, name: league.name, teams } : null;
      } catch {
        return null; // a competition that fails to load is left out
      }
    }),
  );
  return leagues.filter((l): l is GameLeague => !!l);
}
