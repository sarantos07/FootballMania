import { cacheLife } from "next/cache";
import { data } from "./index";
import type { LeagueCode } from "./types";

/*
 * Cached data access for Server Components. With the mock provider this is
 * computed once at build time; with a real API the same functions cache the
 * responses and refresh them hourly.
 */

export async function getLeagues() {
  "use cache";
  cacheLife("hours");
  return data.getLeagues();
}

export async function getLeague(code: LeagueCode) {
  "use cache";
  cacheLife("hours");
  return data.getLeague(code);
}

export async function getStandings(code: LeagueCode) {
  "use cache";
  cacheLife("hours");
  return data.getStandings(code);
}

export async function getTeam(code: LeagueCode, slug: string) {
  "use cache";
  cacheLife("hours");
  return data.getTeam(code, slug);
}
