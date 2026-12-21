/**
 * football-data.org provider (https://www.football-data.org, API v4) for the
 * competitions its free plan covers: the Premier League, La Liga, Serie A,
 * Bundesliga, Ligue 1, Eredivisie, Primeira Liga and the Champions League.
 *
 * The free plan allows 10 requests a minute with no daily cap, so data is
 * refreshed every hour:
 *   - standings: 1 request per competition
 *   - matches: 1 request per competition (the whole season), only for team
 *     pages and the Champions League knockout bracket
 *   - teams (stadium, coach, country, squads): 1 request per competition, team
 *     pages and Ballzy's player questions only
 * Any failure falls back to the other provider (Highlightly or sample data).
 */
import { cacheLife } from "next/cache";
import { buildKnockout, type KnockoutMatch } from "./knockout";
import { FEATURED, LEAGUES, zoneFor, type LeagueConfig } from "./leagues";
import { initialsFor, slugify } from "./mock";
import type {
  ClubInfo,
  DataProvider,
  Fetched,
  KnockoutRoundKey,
  League,
  LeagueCode,
  Match,
  Result,
  SplitStats,
  Squad,
  StandingRow,
  Team,
  TeamDetail,
} from "./types";

const BASE_URL = process.env.FOOTBALL_DATA_BASE_URL || "https://api.football-data.org";
const TIME_ZONE = "Europe/Athens";

/** Our codes → football-data.org competition codes (free plan). */
const COMPETITIONS: Partial<Record<LeagueCode, string>> = {
  ENG: "PL",
  ESP: "PD",
  ITA: "SA",
  GER: "BL1",
  FRA: "FL1",
  NED: "DED",
  POR: "PPL",
  UCL: "CL",
};

export function hasFootballDataKey(): boolean {
  return Boolean(process.env.FOOTBALL_DATA_KEY);
}

export function coveredByFootballData(code: LeagueCode): boolean {
  return code in COMPETITIONS;
}

// ---------- API response shapes (only the fields we use)

interface FdTeam {
  id: number;
  name: string;
  shortName?: string | null;
  tla?: string | null;
  crest?: string | null;
}

/** A team from /competitions/{c}/teams (only the fields we use). */
interface FdClub extends FdTeam {
  squad?: Array<{ name: string; position?: string | null; nationality?: string | null; dateOfBirth?: string | null }> | null;
  area?: { name?: string } | null;
  venue?: string | null;
  founded?: number | null;
  coach?: { name?: string | null } | null;
}

interface FdRow {
  position: number;
  team: FdTeam;
  playedGames: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
}

interface FdStandings {
  season: { startDate: string; currentMatchday?: number | null };
  standings: Array<{ stage: string; type: "TOTAL" | "HOME" | "AWAY"; table: FdRow[] }>;
}

interface FdScore {
  duration?: string;
  fullTime?: { home: number | null; away: number | null };
  regularTime?: { home: number | null; away: number | null };
  extraTime?: { home: number | null; away: number | null };
  penalties?: { home: number | null; away: number | null };
}

interface FdMatch {
  id: number;
  utcDate: string;
  status: string;
  stage: string;
  homeTeam: FdTeam;
  awayTeam: FdTeam;
  score: FdScore;
}

// ---------- HTTP

/** One cached GET, refreshed every hour. */
async function get<T>(path: string, query: Record<string, string | number> = {}): Promise<T> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 24 * 3600 });

  const key = process.env.FOOTBALL_DATA_KEY;
  if (!key) throw new Error("FOOTBALL_DATA_KEY is not set");
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));

  const res = await fetch(url, { headers: { "X-Auth-Token": key } });
  if (!res.ok) throw new Error(`[football-data] ${res.status} ${res.statusText} for ${url.pathname}`);
  return (await res.json()) as T;
}

// ---------- mapping helpers

function configFor(code: LeagueCode): LeagueConfig {
  return LEAGUES.find((l) => l.code === code)!;
}

function competition(code: LeagueCode): string {
  const c = COMPETITIONS[code];
  if (!c) throw new Error(`[football-data] ${code} is not on the free plan`);
  return c;
}

/** Greek clubs in the Champions League, matched loosely by name. */
const GREEK: Array<[RegExp, string]> = [
  [/olympia[kc]os/i, "Ολυμπιακός"], // not Olympique (Marseille, Lyon)
  [/\bpaok\b/i, "ΠΑΟΚ"],
  [/panathina/i, "Παναθηναϊκός"],
  [/\baek\b/i, "ΑΕΚ"],
];

/** Highlightly's names for clubs that share too few words with football-data.org's. */
const OTHER_NAMES: Record<string, string> = {
  "Stade Rennais FC 1901": "Rennes",
  NEC: "NEC Nijmegen",
  AZ: "AZ Alkmaar",
};

function toTeam(team: FdTeam, config: LeagueConfig): Team {
  const name = team.shortName || team.name;
  const slug = slugify(name);
  const known = config.teams.find(([n]) => slugify(n) === slug);
  return {
    slug,
    name,
    nameEl: known?.[1] ?? GREEK.find(([re]) => re.test(team.name))?.[1],
    initials: known?.[2] ?? team.tla ?? initialsFor(name),
    id: team.id,
    logo: team.crest ?? undefined,
    provider: "football-data",
    aliases: OTHER_NAMES[team.name] ? [team.name, OTHER_NAMES[team.name]] : [team.name],
  };
}

function seasonOf(s: FdStandings): number {
  return Number(s.season.startDate.slice(0, 4));
}

function split(r: FdRow | undefined): SplitStats {
  if (!r) return { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
  return { played: r.playedGames, won: r.won, drawn: r.draw, lost: r.lost, goalsFor: r.goalsFor, goalsAgainst: r.goalsAgainst, points: r.points };
}

function localDateTime(iso: string): { date: string; kickoff: string } {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const kickoff = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return { date, kickoff };
}

const isFinished = (m: FdMatch) => m.status === "FINISHED" || m.status === "AWARDED";
const isUpcoming = (m: FdMatch) => m.status === "SCHEDULED" || m.status === "TIMED";

/** Goals after regular and extra time (a shoot-out isn't counted as goals). */
function goals(s: FdScore): [number, number] | null {
  if (s.duration === "PENALTY_SHOOTOUT" && s.regularTime?.home != null && s.regularTime.away != null) {
    return [s.regularTime.home + (s.extraTime?.home ?? 0), s.regularTime.away + (s.extraTime?.away ?? 0)];
  }
  const ft = s.fullTime;
  return ft?.home != null && ft.away != null ? [ft.home, ft.away] : null;
}

function toMatch(m: FdMatch, config: LeagueConfig): Match {
  const score = isFinished(m) ? goals(m.score) : null;
  return {
    ...localDateTime(m.utcDate),
    home: toTeam(m.homeTeam, config),
    away: toTeam(m.awayTeam, config),
    homeGoals: score?.[0],
    awayGoals: score?.[1],
  };
}

// ---------- real data

async function standings(code: LeagueCode) {
  const config = configFor(code);
  const res = await get<FdStandings>(`/v4/competitions/${competition(code)}/standings`);
  const table = (type: string) => res.standings.find((s) => s.type === type)?.table ?? [];
  const total = table("TOTAL");
  if (!total.length) throw new Error(`[football-data] empty standings for ${code}`);
  const rows: StandingRow[] = total.map((r) => ({
    position: r.position,
    team: toTeam(r.team, config),
    played: r.playedGames,
    won: r.won,
    drawn: r.draw,
    lost: r.lost,
    goalsFor: r.goalsFor,
    goalsAgainst: r.goalsAgainst,
    goalDifference: r.goalDifference,
    points: r.points,
    form: [] as Result[], // filled on team pages from the matches
    zone: zoneFor(config, r.position, total.length),
  }));
  const home = table("HOME");
  const away = table("AWAY");
  return { rows, home, away, season: seasonOf(res) };
}

async function league(code: LeagueCode): Promise<League> {
  const config = configFor(code);
  const { rows, season } = await standings(code);
  return {
    code,
    kind: config.kind,
    uefaRank: config.uefaRank,
    name: config.name,
    country: config.country,
    season: `${season}/${String((season + 1) % 100).padStart(2, "0")}`,
    matchday: Math.max(...rows.map((r) => r.played)),
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

async function matches(code: LeagueCode, season: number): Promise<FdMatch[]> {
  const res = await get<{ matches: FdMatch[] }>(`/v4/competitions/${competition(code)}/matches`, { season });
  return res.matches.filter((m) => !Number.isNaN(Date.parse(m.utcDate))).sort((a, b) => a.utcDate.localeCompare(b.utcDate));
}

async function team(code: LeagueCode, slug: string): Promise<Fetched<TeamDetail | null>> {
  const config = configFor(code);
  const [{ rows, home, away, season }, lg] = await Promise.all([standings(code), league(code)]);
  const row = rows.find((r) => r.team.slug === slug);
  if (!row) return { value: null, degraded: false };
  const id = row.team.id;
  const base = { league: lg, row, home: split(home.find((r) => r.team.id === id)), away: split(away.find((r) => r.team.id === id)) };

  let own: FdMatch[];
  try {
    own = (await matches(code, season)).filter((m) => m.homeTeam.id === id || m.awayTeam.id === id);
  } catch (error) {
    console.error(`[football-data] matches ${code} failed, showing the team without them:`, message(error));
    return { value: { ...base, recent: [], upcoming: [], matchesUnavailable: true }, degraded: true };
  }
  const finished = own.filter(isFinished).map((m) => toMatch(m, config));
  const upcoming = own.filter(isUpcoming).slice(0, 3).map((m) => toMatch(m, config));
  const form: Result[] = finished.slice(-5).map((m) => {
    const isHome = m.home.slug === slug;
    const gf = (isHome ? m.homeGoals : m.awayGoals) ?? 0;
    const ga = (isHome ? m.awayGoals : m.homeGoals) ?? 0;
    return gf > ga ? "W" : gf === ga ? "D" : "L";
  });
  return { value: { ...base, row: { ...row, form }, recent: finished.slice(-5).reverse(), upcoming }, degraded: false };
}

async function club(code: LeagueCode, team: Team): Promise<ClubInfo | null> {
  const res = await get<{ teams: FdClub[] }>(`/v4/competitions/${competition(code)}/teams`);
  const c = res.teams.find((t) => t.id === team.id);
  if (!c) return null;
  return {
    country: c.area?.name || undefined,
    venue: c.venue || undefined,
    founded: c.founded || undefined,
    coach: c.coach?.name || undefined,
  };
}

async function squads(code: LeagueCode): Promise<Squad[]> {
  const config = configFor(code);
  const res = await get<{ teams: FdClub[] }>(`/v4/competitions/${competition(code)}/teams`);
  return res.teams.map((t) => ({
    team: toTeam(t, config),
    players: (t.squad ?? []).map((p) => ({
      name: p.name,
      position: p.position || undefined,
      nationality: p.nationality || undefined,
      dateOfBirth: p.dateOfBirth?.slice(0, 10) || undefined,
    })),
  }));
}

const STAGES: Record<string, KnockoutRoundKey> = {
  PLAYOFFS: "R32", // knockout play-offs (9th–24th); qualifying play-offs are filtered out by date
  LAST_16: "R16",
  QUARTER_FINALS: "QF",
  SEMI_FINALS: "SF",
  FINAL: "F",
};

async function knockout(code: LeagueCode) {
  const config = configFor(code);
  const { season } = await standings(code);
  // The knockout phase starts in February: before then there is nothing to fetch.
  const start = Date.UTC(season + 1, 0, 1);
  if (Date.now() < Date.UTC(season + 1, 1, 1)) return [];
  const list: KnockoutMatch[] = [];
  for (const m of await matches(code, season)) {
    const round = STAGES[m.stage];
    if (!round || Date.parse(m.utcDate) < start) continue;
    const p = m.score.penalties;
    list.push({
      ...toMatch(m, config),
      round,
      finished: isFinished(m),
      penalties: p?.home != null && p.away != null ? [p.home, p.away] : undefined,
    });
  }
  return buildKnockout(list);
}

// ---------- provider: football-data.org where it has the competition, `other` elsewhere

function message(error: unknown): unknown {
  return error instanceof Error ? error.message : error;
}

/**
 * Wraps another provider: the competitions football-data.org covers come from
 * it, the rest (and any failure) from `other`.
 */
export function withFootballData(other: DataProvider): DataProvider {
  async function pick<T>(code: LeagueCode, label: string, real: () => Promise<T>, fallback: () => Promise<Fetched<T>>): Promise<Fetched<T>> {
    if (!coveredByFootballData(code)) return fallback();
    try {
      return { value: await real(), degraded: false };
    } catch (error) {
      console.error(`[football-data] ${label} failed, using the other source:`, message(error));
      return { ...(await fallback()), degraded: true };
    }
  }

  const provider: DataProvider = {
    prerenderAllTeams: false,
    source: other.source === "highlightly" ? "football-data+highlightly" : "football-data",

    async getLeagues() {
      const all = await Promise.all(FEATURED.map((l) => provider.getLeague(l.code)));
      return { value: all.map((r) => r.value).filter((l): l is League => l !== null), degraded: all.some((r) => r.degraded) };
    },
    getLeague: (code) => pick<League | null>(code, `league ${code}`, () => league(code), () => other.getLeague(code)),
    getStandings: (code) => pick(code, `standings ${code}`, async () => (await standings(code)).rows, () => other.getStandings(code)),
    async getTeam(code, slug) {
      if (!coveredByFootballData(code)) return other.getTeam(code, slug);
      try {
        return await team(code, slug);
      } catch (error) {
        console.error(`[football-data] team ${code}/${slug} failed, trying the other source:`, message(error));
        const r = await other.getTeam(code, slug);
        return { ...r, degraded: true };
      }
    },
    getKnockout: (code) =>
      configFor(code).kind === "cup"
        ? pick(code, `knockout ${code}`, () => knockout(code), () => other.getKnockout(code))
        : other.getKnockout(code),
    async getClub(code, team) {
      if (coveredByFootballData(code) && team.provider === "football-data") return club(code, team);
      return (await other.getClub?.(code, team)) ?? null;
    },
    async getSquads(code) {
      if (coveredByFootballData(code)) return squads(code);
      return (await other.getSquads?.(code)) ?? [];
    },
  };
  return provider;
}
