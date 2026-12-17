/**
 * Highlightly football API provider (https://highlightly.net/football-api/).
 *
 * Budget: the free plan allows 100 requests a day, so every request is cached
 * and shared between pages and languages:
 *   - league lookup (id + current season): 1 per league, cached for days
 *   - standings: 1 per league, refreshed every 4 hours
 *   - team matches: 2 per team (home + away), only when a team page is opened
 * Any failure for a league falls back to the sample data for that league.
 */
import { cacheLife } from "next/cache";
import { LEAGUES, type LeagueConfig } from "./leagues";
import { initialsFor, mockProvider, slugify } from "./mock";
import type {
  DataProvider,
  League,
  LeagueCode,
  Match,
  Result,
  SplitStats,
  StandingRow,
  Team,
  TeamDetail,
  Zone,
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
  date: string;
  homeTeam: ApiTeam;
  awayTeam: ApiTeam;
  state?: { description?: string; score?: { current?: string } };
}

interface Paginated<T> {
  data: T[];
  pagination?: { totalCount: number; offset: number; limit: number };
}

// ---------- HTTP

export function hasHighlightlyKey(): boolean {
  return Boolean(process.env.HIGHLIGHTLY_API_KEY);
}

/** One cached GET. `ttl` picks how long the response is reused. */
async function get<T>(path: string, query: Record<string, string | number>, ttl: "days" | "4h"): Promise<T> {
  "use cache";
  if (ttl === "days") cacheLife("days");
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
  const res = await get<Paginated<ApiLeague>>("/leagues", { countryName: config.api.country }, "days");
  const wanted = config.api.names.map(normalize);
  const candidates = res.data;
  const match =
    candidates.find((l) => wanted.includes(normalize(l.name))) ??
    candidates.find((l) => wanted.some((w) => normalize(l.name).startsWith(w)));
  if (!match) {
    throw new Error(
      `[highlightly] league not found for ${config.code}; got: ${res.data.map((l) => `${l.id}:${l.name}`).join(", ")}`,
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

function zoneFor(position: number, total: number, config: LeagueConfig): Zone {
  const { cl, el, rel } = config.zones;
  if (position <= cl) return "CL";
  if (position <= cl + el) return "EL";
  if (position > total - rel) return "REL";
  return null;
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

async function realStandings(code: LeagueCode): Promise<{ rows: StandingRow[]; raw: ApiStandingRow[]; season: number }> {
  const config = configFor(code);
  const { id, season } = await resolveLeague(config);
  const res = await get<ApiStandings>("/standings", { leagueId: id, season }, "4h");
  // Leagues with play-offs return several groups; the regular season is the largest.
  const group = [...res.groups].sort((a, b) => b.standings.length - a.standings.length)[0];
  if (!group?.standings.length) throw new Error(`[highlightly] empty standings for ${code}`);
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
      zone: zoneFor(r.position, raw.length, config),
    };
  });
  return { rows, raw, season };
}

async function realLeague(code: LeagueCode): Promise<League> {
  const config = configFor(code);
  const { rows, season } = await realStandings(code);
  return {
    code,
    uefaRank: config.uefaRank,
    name: config.name,
    country: config.country,
    season: `${season}/${String((season + 1) % 100).padStart(2, "0")}`,
    matchday: Math.max(...rows.map((r) => r.played)),
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

async function teamMatches(leagueId: number, season: number, teamId: number): Promise<ApiMatch[]> {
  const [home, away] = await Promise.all([
    get<Paginated<ApiMatch>>("/matches", { leagueId, season, homeTeamId: teamId, limit: 100 }, "4h"),
    get<Paginated<ApiMatch>>("/matches", { leagueId, season, awayTeamId: teamId, limit: 100 }, "4h"),
  ]);
  return [...home.data, ...away.data]
    .filter((m) => !Number.isNaN(Date.parse(m.date))) // skip malformed entries instead of failing the page
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function realTeam(code: LeagueCode, slug: string): Promise<TeamDetail | null> {
  const config = configFor(code);
  const [{ rows, raw }, league, ids] = await Promise.all([realStandings(code), realLeague(code), resolveLeague(config)]);
  const index = rows.findIndex((r) => r.team.slug === slug);
  if (index < 0) return null;
  const row = rows[index];
  const matches = await teamMatches(ids.id, ids.season, row.team.id!);

  const toMatch = (m: ApiMatch): Match => {
    const score = FINISHED.test(m.state?.description ?? "") ? parseScore(m.state?.score?.current) : null;
    return {
      ...localDateTime(m.date),
      home: toTeam(m.homeTeam, config),
      away: toTeam(m.awayTeam, config),
      homeGoals: score?.[0],
      awayGoals: score?.[1],
    };
  };
  const finished = matches.filter((m) => FINISHED.test(m.state?.description ?? "")).map(toMatch);
  const upcoming = matches.filter((m) => UPCOMING.test(m.state?.description ?? "")).slice(0, 3).map(toMatch);

  const form: Result[] = finished.slice(-5).map((m) => {
    const isHome = m.home.slug === slug;
    const gf = (isHome ? m.homeGoals : m.awayGoals) ?? 0;
    const ga = (isHome ? m.awayGoals : m.homeGoals) ?? 0;
    return gf > ga ? "W" : gf === ga ? "D" : "L";
  });

  return {
    league,
    row: { ...row, form },
    recent: finished.slice(-5).reverse(),
    upcoming,
    home: split(raw[index].home),
    away: split(raw[index].away),
  };
}

// ---------- provider with per-league fallback to the sample data

async function withFallback<T>(label: string, real: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  try {
    return await real();
  } catch (error) {
    console.error(`[highlightly] ${label} failed, using sample data:`, error instanceof Error ? error.message : error);
    return fallback();
  }
}

export const highlightlyProvider: DataProvider = {
  prerenderAllTeams: false,
  source: "highlightly",

  async getLeagues() {
    return Promise.all(LEAGUES.map((l) => highlightlyProvider.getLeague(l.code) as Promise<League>));
  },

  async getLeague(code) {
    return withFallback(`league ${code}`, () => realLeague(code), () => mockProvider.getLeague(code));
  },

  async getStandings(code) {
    return withFallback(
      `standings ${code}`,
      async () => (await realStandings(code)).rows,
      () => mockProvider.getStandings(code),
    );
  },

  async getTeam(code, slug) {
    return withFallback(`team ${code}/${slug}`, () => realTeam(code, slug), () => mockProvider.getTeam(code, slug));
  },
};
