import type { League, LeagueCode, StandingRow } from "./types";

/**
 * Leaders of the other top flights whose live table this server has already
 * loaded (someone opened the league page). The homepage ticker shows them
 * without spending API requests. Kept in memory: empty again after a restart
 * until the pages are visited.
 */
const known = new Map<LeagueCode, { league: League; row: StandingRow }>();

export function rememberLeader(league: League, row: StandingRow | undefined) {
  if (row) known.set(league.code, { league, row });
}

export function knownLeaders() {
  return [...known.values()];
}
