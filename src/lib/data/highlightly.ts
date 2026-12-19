/**
 * Highlightly football API provider (https://highlightly.net/football-api/).
 *
 * Budget: the free plan allows 100 requests a day, so every request is cached
 * and shared between pages and languages:
 *   - league lookup (id + current season): 1 per league, cached for days
 *   - standings: 1 per league, refreshed every 4 hours (12 for the other top
 *     flights, which load only when their page is opened)
 *   - team matches: 2 per team (home + away), only when a team page is opened
 * Any failure for a league falls back to the sample data for that league.
 */
import { cacheLife } from "next/cache";
import { buildKnockout, knockoutRoundOf, type KnockoutMatch } from "./knockout";
import { FEATURED, LEAGUES, zoneFor, type LeagueConfig } from "./leagues";
import { rememberLeader } from "./leaders";
import { initialsFor, mockProvider, slugify } from "./mock";
import type {
  DataProvider,
  Fetched,
  League,
  LeagueCode,
  Match,
  Result,
  SplitStats,
  StandingRow,
  Team,
  TeamDetail,
} from "./types";

// Overridable for local testing against a stub server.
const BASE_URL = process.env.HIGHLIGHTLY_BASE_URL || "https://soccer.highlightly.net";
const TIME_ZONE = "Europe/Athens";

// ---------- API response shapes (only the fields we use)

interface ApiLeague {
  id: number;
  name: string;
  country?: { code?: string; name?: string };
  seasons?: Array<{ season: number }>;
}

interface ApiTeam {
  id: number;
  name: string;
  logo?: string;
}

interface ApiStats {
  wins: number;
  draws: number;
  games: number;
  loses: number;
  scoredGoals: number;
  receivedGoals: number;
}

interface ApiStandingRow {
  position: number;
  points: number;
  team: ApiTeam;
  total: ApiStats;
  home?: ApiStats;
  away?: ApiStats;
}

interface ApiStandings {
  groups: Array<{ name: string; standings: ApiStandingRow[] }>;
  league: { id: number; name: string; season: number };
}

interface ApiMatch {
  id: number;
  round?: string;
  date: string;
  homeTeam: ApiTeam;
  awayTeam: ApiTeam;
  state?: { description?: string; score?: { current?: string; penalties?: string | null } };
}

interface Paginated<T> {
  data: T[];
  pagination?: { totalCount: number; offset: number; limit: number };
}

// ---------- HTTP

export function hasHighlightlyKey(): boolean {
  return Boolean(process.env.HIGHLIGHTLY_API_KEY);
}

type Ttl = "days" | "12h" | "4h";

/** How often a league's standings and matches are refreshed. */
function ttlFor(config: LeagueConfig): Ttl {
  return config.more ? "12h" : "4h";
}

/** One cached GET. `ttl` picks how long the response is reused. */
async function get<T>(path: string, query: Record<string, string | number>, ttl: Ttl): Promise<T> {
  "use cache";
  if (ttl === "days") cacheLife("days");
  else if (ttl === "12h") cacheLife({ stale: 300, revalidate: 12 * 3600, expire: 48 * 3600 });
  else cacheLife({ stale: 300, revalidate: 4 * 3600, expire: 24 * 3600 });

  const key = process.env.HIGHLIGHTLY_API_KEY;
  if (!key) throw new Error("HIGHLIGHTLY_API_KEY is not set");
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));

  const res = await fetch(url, { headers: { "x-rapidapi-key": key } });
  const remaining = res.headers.get("x-ratelimit-requests-remaining");
  if (remaining !== null && Number(remaining) < 10) {
    console.warn(`[highlightly] only ${remaining} requests left today`);
  }
  if (!res.ok) {
    throw new Error(`[highlightly] ${res.status} ${res.statusText} for ${url.pathname}`);
  }
  return (await res.json()) as T;
}

// ---------- mapping helpers

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function configFor(code: LeagueCode): LeagueConfig {
  return LEAGUES.find((l) => l.code === code)!;
}

/** Finds the league's id and current season in the API. */
async function resolveLeague(config: LeagueConfig): Promise<{ id: number; season: number }> {
  // Known id: no lookup request. Seasons are numbered by their starting year
  // (2026 = 2026/27) and start in July.
  if (config.api.id) {
    const now = new Date();
    return { id: config.api.id, season: now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1 };
  }
  // Country spellings differ between APIs: try each until one has leagues.
  let candidates: ApiLeague[] = [];
  for (const countryName of config.api.countries ?? [config.api.country]) {
    candidates = (await get<Paginated<ApiLeague>>("/leagues", { countryName }, "days")).data;
    if (candidates.length) break;
  }
  const wanted = config.api.names.map(normalize);
  const match =
    candidates.find((l) => wanted.includes(normalize(l.name))) ??
    candidates.find((l) => wanted.some((w) => normalize(l.name).startsWith(w)));
  if (!match) {
    throw new Error(
      `[highlightly] league not found for ${config.code}; got: ${candidates.map((l) => `${l.id}:${l.name}`).join(", ")}`,
    );
  }
  const season = Math.max(...(match.seasons ?? []).map((s) => s.season));
  if (!Number.isFinite(season)) throw new Error(`[highlightly] no seasons for ${config.code}`);
  return { id: match.id, season };
}

function toTeam(team: ApiTeam, config: LeagueConfig): Team {
  const slug = slugify(team.name);
  // Reuse the Greek name / initials from our config when the API name matches.
  const known = config.teams.find(([name]) => slugify(name) === slug);
  return {
    slug,
    name: team.name,
    nameEl: config.api.nameEl?.[team.name] ?? known?.[1],
    initials: known?.[2] ?? initialsFor(team.name),
    id: team.id,
    logo: team.logo,
  };
}

function parseScore(score?: string): [number, number] | null {
  const m = score?.match(/(\d+)\s*-\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

const FINISHED = /^(finished|awarded)/i;
const UPCOMING = /^(not started|to be announced)/i;

function localDateTime(iso: string): { date: string; kickoff: string } {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const kickoff = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return { date, kickoff };
}

function split(s: ApiStats | undefined): SplitStats {
  if (!s) return { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
  return {
    played: s.games,
    won: s.wins,
    drawn: s.draws,
    lost: s.loses,
    goalsFor: s.scoredGoals,
    goalsAgainst: s.receivedGoals,
    points: s.wins * 3 + s.draws,
  };
}

// ---------- real data

/** Leagues with play-offs return several groups; the regular season is the largest. */
async function largestGroup(leagueId: number, season: number, config: LeagueConfig) {
  const res = await get<ApiStandings>("/standings", { leagueId, season }, ttlFor(config));
  const group = [...res.groups].sort((a, b) => b.standings.length - a.standings.length)[0];
  return group?.standings.length ? group : null;
}

async function realStandings(code: LeagueCode): Promise<{ rows: StandingRow[]; raw: ApiStandingRow[]; id: number; season: number }> {
  const config = configFor(code);
  const resolved = await resolveLeague(config);
  let season = resolved.season;
  let group = await largestGroup(resolved.id, season, config);
  // A looked-up league may already list next season with an empty table
  // (calendar-year leagues in winter): fall back to the season before.
  if (!group && !config.api.id) group = await largestGroup(resolved.id, --season, config);
  if (!group) throw new Error(`[highlightly] empty standings for ${code}`);
  const raw = [...group.standings].sort((a, b) => a.position - b.position);
  const rows = raw.map((r) => {
    const t = r.total;
    return {
      position: r.position,
      team: toTeam(r.team, config),
      played: t.games,
      won: t.wins,
      drawn: t.draws,
      lost: t.loses,
      goalsFor: t.scoredGoals,
      goalsAgainst: t.receivedGoals,
      goalDifference: t.scoredGoals - t.receivedGoals,
      points: r.points,
      form: [] as Result[], // not in the standings response; filled on team pages
      zone: zoneFor(config, r.position, raw.length),
    };
  });
  return { rows, raw, id: resolved.id, season };
}

async function realLeague(code: LeagueCode): Promise<League> {
  const config = configFor(code);
  const { rows, season } = await realStandings(code);
  const league: League = {
    code,
    kind: config.kind,
    uefaRank: config.uefaRank,
    name: config.name,
    country: config.country,
    season: `${season}/${String((season + 1) % 100).padStart(2, "0")}`,
    matchday: Math.max(...rows.map((r) => r.played)),
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  if (config.more) rememberLeader(league, rows[0]);
  return league;
}

function isFinished(m: ApiMatch): boolean {
  return FINISHED.test(m.state?.description ?? "");
}

function apiMatch(m: ApiMatch, config: LeagueConfig): Match {
  const score = isFinished(m) ? parseScore(m.state?.score?.current) : null;
  return {
    ...localDateTime(m.date),
    home: toTeam(m.homeTeam, config),
    away: toTeam(m.awayTeam, config),
    homeGoals: score?.[0],
    awayGoals: score?.[1],
  };
}

/**
 * Every match of the league's season, shared by all of its team pages: one set
 * of requests (100 matches each, the API maximum) per league instead of two
 * per team.
 */
async function leagueMatches(leagueId: number, season: number, ttl: Ttl = "4h"): Promise<ApiMatch[]> {
  const PAGE = 100;
  const query = { leagueId, season, limit: PAGE };
  const first = await get<Paginated<ApiMatch>>("/matches", { ...query, offset: 0 }, ttl);
  const total = first.pagination?.totalCount ?? first.data.length;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(total / PAGE) - 1) }, (_, i) =>
      get<Paginated<ApiMatch>>("/matches", { ...query, offset: (i + 1) * PAGE }, ttl),
    ),
  );
  return [first, ...rest]
    .flatMap((page) => page.data)
    .filter((m) => !Number.isNaN(Date.parse(m.date))) // skip malformed entries instead of failing the page
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Team page from live data. Throws if the standings can't be loaded; if only
 * the matches fail, returns the standings-based part and marks it degraded.
 */
async function realTeam(code: LeagueCode, slug: string): Promise<Fetched<TeamDetail | null>> {
  const config = configFor(code);
  const [{ rows, raw, id, season }, league] = await Promise.all([realStandings(code), realLeague(code)]);
  const index = rows.findIndex((r) => r.team.slug === slug);
  if (index < 0) return { value: null, degraded: false }; // the team really doesn't exist
  const row = rows[index];
  const base = { league, row, home: split(raw[index].home), away: split(raw[index].away) };

  let matches: ApiMatch[];
  try {
    const teamId = row.team.id;
    matches = (await leagueMatches(id, season, ttlFor(config))).filter(
      (m) => m.homeTeam.id === teamId || m.awayTeam.id === teamId,
    );
  } catch (error) {
    console.error(`[highlightly] matches ${code} failed, showing the team without them:`, message(error));
    return { value: { ...base, recent: [], upcoming: [], matchesUnavailable: true }, degraded: true };
  }

  const toMatch = (m: ApiMatch) => apiMatch(m, config);
  const finished = matches.filter((m) => FINISHED.test(m.state?.description ?? "")).map(toMatch);
  const upcoming = matches.filter((m) => UPCOMING.test(m.state?.description ?? "")).slice(0, 3).map(toMatch);

  const form: Result[] = finished.slice(-5).map((m) => {
    const isHome = m.home.slug === slug;
    const gf = (isHome ? m.homeGoals : m.awayGoals) ?? 0;
    const ga = (isHome ? m.awayGoals : m.homeGoals) ?? 0;
    return gf > ga ? "W" : gf === ga ? "D" : "L";
  });

  return {
    value: { ...base, row: { ...row, form }, recent: finished.slice(-5).reverse(), upcoming },
    degraded: false,
  };
}

// ---------- provider with per-league fallback to the sample data

function message(error: unknown): unknown {
  return error instanceof Error ? error.message : error;
}

async function withFallback<T>(
  label: string,
  real: () => Promise<T>,
  fallback: () => Promise<Fetched<T>>,
): Promise<Fetched<T>> {
  try {
    return { value: await real(), degraded: false };
  } catch (error) {
    console.error(`[highlightly] ${label} failed, using sample data:`, message(error));
    return { value: (await fallback()).value, degraded: true };
  }
}

export const highlightlyProvider: DataProvider = {
  prerenderAllTeams: false,
  source: "highlightly",

  async getLeagues() {
    // Only the featured competitions: the other top flights load on their own pages.
    const all = await Promise.all(FEATURED.map((l) => highlightlyProvider.getLeague(l.code)));
    return {
      value: all.map((r) => r.value).filter((l): l is League => l !== null),
      degraded: all.some((r) => r.degraded),
    };
  },

  async getLeague(code) {
    return withFallback<League | null>(`league ${code}`, () => realLeague(code), () => mockProvider.getLeague(code));
  },

  async getStandings(code) {
    return withFallback(
      `standings ${code}`,
      async () => (await realStandings(code)).rows,
      () => mockProvider.getStandings(code),
    );
  },

  async getTeam(code, slug) {
    try {
      return await realTeam(code, slug);
    } catch (error) {
      console.error(`[highlightly] team ${code}/${slug} failed, trying sample data:`, message(error));
      const sample = (await mockProvider.getTeam(code, slug)).value;
      // Live team names rarely exist in the sample data. Not finding the team
      // there doesn't mean it doesn't exist, so show the error page, not a 404.
      if (!sample) throw error;
      return { value: sample, degraded: true };
    }
  },

  async getKnockout(code) {
    const config = configFor(code);
    if (config.kind !== "cup") return { value: [], degraded: false };
    try {
      const { id, season } = await resolveLeague(config);
      // The knockout phase starts in February: before then there is nothing to fetch.
      if (Date.now() < Date.UTC(season + 1, 1, 1)) return { value: [], degraded: false };
      const matches: KnockoutMatch[] = [];
      for (const m of await leagueMatches(id, season)) {
        const round = knockoutRoundOf(m.round);
        if (!round) continue;
        const pens = parseScore(m.state?.score?.penalties ?? undefined);
        matches.push({ ...apiMatch(m, config), round, finished: isFinished(m), penalties: pens ?? undefined });
      }
      return { value: buildKnockout(matches), degraded: false };
    } catch (error) {
      console.error(`[highlightly] knockout ${code} failed:`, message(error));
      return { value: [], degraded: true };
    }
  },
};
