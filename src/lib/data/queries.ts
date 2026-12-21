import { cacheLife } from "next/cache";
import { data } from "./index";
import { slugify } from "./mock";
import { LEAGUES } from "./leagues";
import type { ClubInfo, League, LeagueCode, Squad, StandingRow, Team, TeamDetail } from "./types";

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
    // Both sources set the Greek name of Greek clubs, whose English names differ.
    if (a.nameEl && a.nameEl === b.nameEl) return true;
    const names = (t: Team) => [t.name, ...(t.aliases ?? [])].map(looseName);
    const bs = names(b);
    if (names(a).some((n) => n !== "" && bs.includes(n))) return true;
    return a.provider ? isShortFor(b, a) : isShortFor(a, b);
  }
  if (a.id !== undefined || b.id !== undefined) return a.id === b.id;
  return a.slug === b.slug;
}

/**
 * Highlightly often drops words that football-data.org keeps: "Brighton" is
 * "Brighton Hove" (Brighton & Hove Albion FC) there. Every word must be in the
 * club's names, one of them in the short name: so "Barcelona" is not
 * "Espanyol" (RCD Espanyol de Barcelona).
 */
function isShortFor(team: Team, fd: Team): boolean {
  const words = looseName(team.name).split("-");
  const short = looseName(fd.name).split("-");
  const all = [fd.name, ...(fd.aliases ?? [])].flatMap((n) => looseName(n).split("-"));
  return words[0] !== "" && words.every((w) => all.includes(w)) && words.some((w) => short.includes(w));
}

/**
 * Looser than sameTeam, for the search list only: names alone, whatever the
 * source (even sample data).
 */
export function sameClubName(a: Team, b: Team): boolean {
  if (a.nameEl && a.nameEl === b.nameEl) return true;
  const names = (t: Team) => [t.name, ...(t.aliases ?? [])].map(looseName).filter((n) => n !== "");
  const bs = names(b);
  return names(a).some((n) => bs.includes(n));
}

/** A club name without accents and common affixes (FC, CF, AC, ...). */
function looseName(name: string): string {
  return slugify(name)
    .split("-")
    .filter((w) => !["fc", "cf", "afc", "ac", "as", "sc", "ssc", "cd", "sl", "fk", "sk", "pae", "sfp", "club", "de", "kv", "nk", "hnk", "gnk", "1907", "1909", "1913"].includes(w))
    .join("-");
}

/** Stadium, coach, country of a club, when the source has them. */
export async function getClub(code: LeagueCode, team: Team): Promise<ClubInfo | null> {
  "use cache";
  try {
    const club = (await data.getClub?.(code, team)) ?? null;
    cacheLife("hours");
    return club;
  } catch (error) {
    console.error(`[club] ${code}/${team.slug} failed:`, error instanceof Error ? error.message : error);
    cacheLife("minutes"); // optional extras: try again soon
    return null;
  }
}

/** For an empty answer (such as a 429 at the 10 requests/minute limit): asked again within half a minute. */
const SOON = { stale: 30, revalidate: 10, expire: 30 };

/** This season's squads of a competition (football-data.org competitions only). */
export async function getSquads(code: LeagueCode): Promise<Squad[]> {
  "use cache";
  try {
    const squads = (await data.getSquads?.(code)) ?? [];
    if (squads.some((s) => s.players.length)) cacheLife("hours");
    else cacheLife(SOON);
    return squads;
  } catch (error) {
    console.error(`[squads] ${code} failed:`, error instanceof Error ? error.message : error);
    cacheLife(SOON);
    return [];
  }
}

/** One competition the team plays in, with its row there. */
export interface Place {
  league: League;
  row: StandingRow;
}

async function placeIn(code: LeagueCode, team: Team): Promise<Place | null> {
  try {
    const [league, rows] = await Promise.all([getLeague(code), getStandings(code)]);
    const row = rows.find((r) => sameTeam(r.team, team));
    return league && row ? { league, row } : null;
  } catch {
    return null; // a competition that fails to load is skipped
  }
}

/**
 * Which of the other top flights a UEFA competition team comes from: its
 * country (football-data.org), else its name in our list of each league's
 * clubs. Costs no request; loading that league then costs 1-2 Highlightly
 * requests, cached for 12 hours.
 */
async function guessMoreLeague(code: LeagueCode, team: Team): Promise<LeagueCode | null> {
  const country = (await getClub(code, team))?.country;
  const more = LEAGUES.filter((l) => l.more);
  if (country) {
    const c = looseName(country);
    const hit = more.find((l) => [l.country.en, ...(l.api.countries ?? [])].some((n) => looseName(n) === c));
    if (hit) return hit.code;
  }
  const names = [team.name, ...(team.aliases ?? [])].map(looseName);
  return more.find((l) => l.teams.some(([n]) => names.includes(looseName(n))))?.code ?? null;
}

/**
 * Every competition the team plays in, its domestic league first: for a
 * league team, the UEFA competition it is in; for a UEFA competition team,
 * its domestic league (one of the 10, else guessed among the other top
 * flights). Uses the cached standings of the featured competitions, so it
 * adds no requests once they are cached.
 */
export async function findPlaces(here: Place): Promise<Place[]> {
  const leagues = await getLeagues();
  const others = leagues.filter((l) => l.code !== here.league.code && l.kind !== here.league.kind);
  const found = (await Promise.all(others.map((l) => placeIn(l.code, here.row.team)))).filter((p) => p !== null);
  if (here.league.kind === "cup" && !found.some((p) => p.league.kind === "league")) {
    const code = await guessMoreLeague(here.league.code, here.row.team);
    const home = code ? await placeIn(code, here.row.team) : null;
    if (home) found.push(home);
  }
  // Never mix sample positions into live ones.
  const places = [here, ...found.filter((p) => !!p.league.sample === !!here.league.sample)];
  return places.sort((a, b) => Number(a.league.kind === "cup") - Number(b.league.kind === "cup"));
}

/** A competition and the team's detail there (null when its matches couldn't load). */
export type ProfilePart = Place & { detail: TeamDetail | null };

/**
 * One profile for a club across all its competitions. `parts[0]` is its home:
 * the domestic league when found, which gives the profile its one address.
 * Null when the team doesn't exist in `code`.
 */
export async function getProfile(code: LeagueCode, slug: string): Promise<{ parts: ProfilePart[]; club: ClubInfo | null } | null> {
  const detail = await getTeam(code, slug);
  if (!detail) return null;
  const places = await findPlaces({ league: detail.league, row: detail.row });
  const parts = await Promise.all(
    places.map(async (p): Promise<ProfilePart> => {
      if (p.league.code === code) return { ...p, row: detail.row, detail };
      const d = await getTeam(p.league.code, p.row.team.slug).catch(() => null); // optional here
      return { ...p, row: d?.row ?? p.row, detail: d };
    }),
  );
  let club: ClubInfo | null = null;
  for (const p of parts) club ??= await getClub(p.league.code, p.row.team);
  return { parts, club };
}
