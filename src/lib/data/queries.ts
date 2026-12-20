import { cacheLife } from "next/cache";
import { data } from "./index";
import { slugify } from "./mock";
import type { League, LeagueCode, StandingRow, Team } from "./types";

/*
 * Cached data access for Server Components. Live data is kept for hours; a
 * fallback (the live source failed) only for minutes, so a temporary API
 * error such as a 429 doesn't pin sample or partial data in the cache.
 */

export async function getLeagues() {
  "use cache";
  const r = await data.getLeagues();
  if (r.degraded) cacheLife("minutes");
  else cacheLife("hours");
  return r.value;
}

export async function getLeague(code: LeagueCode) {
  "use cache";
  const r = await data.getLeague(code);
  if (r.degraded) cacheLife("minutes");
  else cacheLife("hours");
  return r.value;
}

export async function getStandings(code: LeagueCode) {
  "use cache";
  const r = await data.getStandings(code);
  if (r.degraded) cacheLife("minutes");
  else cacheLife("hours");
  return r.value;
}

/** Throws when no data at all can be loaded (shown by error.tsx); null means the team doesn't exist. */
export async function getTeam(code: LeagueCode, slug: string) {
  "use cache";
  const r = await data.getTeam(code, slug);
  if (r.degraded) cacheLife("minutes");
  else cacheLife("hours");
  return r.value;
}

/** Knockout rounds of a UEFA competition (empty for leagues and before February). */
export async function getKnockout(code: LeagueCode) {
  "use cache";
  const r = await data.getKnockout(code);
  if (r.degraded) cacheLife("minutes");
  else cacheLife("hours");
  return r.value;
}

/**
 * Same club across competitions: the provider's team id for live data, the
 * slug for sample data. A live team never matches a sample one (no id), so a
 * competition that fell back to sample data can't show made-up positions.
 */
export function sameTeam(a: Team, b: Team): boolean {
  // Ids from two different APIs can't be compared: match the names instead.
  if (a.id !== undefined && b.id !== undefined && a.provider !== b.provider) {
    const names = (t: Team) => [t.name, ...(t.aliases ?? [])].map(looseName);
    const bs = names(b);
    return names(a).some((n) => n !== "" && bs.includes(n));
  }
  if (a.id !== undefined || b.id !== undefined) return a.id === b.id;
  return a.slug === b.slug;
}

/** A club name without accents and common affixes (FC, CF, AC, ...). */
function looseName(name: string): string {
  return slugify(name)
    .split("-")
    .filter((w) => !["fc", "cf", "afc", "ac", "as", "sc", "ssc", "cd", "sl", "fk", "sk", "pae", "sfp", "club", "de", "1907", "1909", "1913"].includes(w))
    .join("-");
}

/**
 * Where else the team plays: for a league team, the UEFA competition it is in;
 * for a team of a UEFA competition, its domestic league (if it is one of the
 * 10). Uses the cached standings only, so it adds no requests once they are
 * cached. A competition that fails to load is skipped.
 */
export async function findTeamElsewhere(code: LeagueCode, team: Team): Promise<Array<{ league: League; row: StandingRow }>> {
  const leagues = await getLeagues();
  const kind = leagues.find((l) => l.code === code)?.kind;
  const others = leagues.filter((l) => l.kind !== kind);
  const found = await Promise.all(
    others.map(async (league) => {
      try {
        const row = (await getStandings(league.code)).find((r) => sameTeam(r.team, team));
        return row ? { league, row } : null;
      } catch {
        return null;
      }
    }),
  );
  return found.filter((f) => f !== null);
}
