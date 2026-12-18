import { cacheLife } from "next/cache";
import { data } from "./index";
import type { LeagueCode } from "./types";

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
