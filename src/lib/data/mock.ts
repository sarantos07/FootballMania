/**
 * Mock data provider: generates a believable, fully consistent sample season
 * for every league (fixtures → results → standings → form → team pages).
 * The output is deterministic, so the same numbers appear on every page and
 * every reload. It is sample data, not real results.
 */
import { FEATURED, LEAGUES, zoneFor, type LeagueConfig } from "./leagues";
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

const SEASON = "2026/27";
/** Sunday of the most recent matchday in the sample season. */
const LAST_MATCHDAY = Date.UTC(2026, 11, 13);
const DAY = 24 * 60 * 60 * 1000;
const KICKOFFS = ["15:00", "17:30", "20:00", "21:45", "19:00"];

// ---------- helpers

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small seeded PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(lambda: number, random: () => number): number {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= random();
  } while (p > limit);
  return k - 1;
}

export function slugify(name: string): string {
  return name
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function initialsFor(name: string): string {
  const words = name.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const raw = words.length >= 2 ? words[0][0] + words[1][0] : name.slice(0, 2);
  return raw.toUpperCase();
}

function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// ---------- season simulation

interface Fixture {
  matchday: number;
  home: number;
  away: number;
}

/** Double round-robin schedule using the circle method. */
function schedule(teamCount: number, random: () => number): Fixture[] {
  if (teamCount < 2) return []; // the other top flights have no sample teams
  const order = Array.from({ length: teamCount }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const rounds = teamCount - 1;
  const firstHalf: Fixture[] = [];
  const arr = [...order];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < teamCount / 2; i++) {
      let home = arr[i];
      let away = arr[teamCount - 1 - i];
      // Berger-style alternation keeps every team's home/away count balanced.
      if (i === 0 ? r % 2 === 1 : i % 2 === 1) [home, away] = [away, home];
      firstHalf.push({ matchday: r + 1, home, away });
    }
    arr.splice(1, 0, arr.pop()!);
  }
  const secondHalf = firstHalf.map((f) => ({ matchday: f.matchday + rounds, home: f.away, away: f.home }));
  return [...firstHalf, ...secondHalf];
}

/** UEFA league phase: 8 matchdays, a fresh pairing of all teams each matchday. */
const LEAGUE_PHASE_MATCHDAYS = 8;
function leaguePhaseSchedule(teamCount: number, random: () => number): Fixture[] {
  const fixtures: Fixture[] = [];
  for (let md = 1; md <= LEAGUE_PHASE_MATCHDAYS; md++) {
    const order = Array.from({ length: teamCount }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let i = 0; i < teamCount; i += 2) {
      const swap = random() < 0.5;
      fixtures.push({ matchday: md, home: order[swap ? i + 1 : i], away: order[swap ? i : i + 1] });
    }
  }
  return fixtures;
}

interface SeasonData {
  league: League;
  config: LeagueConfig;
  teams: Team[];
  matches: Array<Match & { matchday: number; homeIdx: number; awayIdx: number }>;
  standings: StandingRow[];
}

/** Wednesday of the latest league-phase matchday played (Tuesday/Thursday around it). */
const LAST_CUP_MATCHDAY = Date.UTC(2026, 11, 9);
/** Matchdays 7 and 8 of the league phase, in January. */
const CUP_JANUARY = [Date.UTC(2027, 0, 20), Date.UTC(2027, 0, 27)];

function matchDate(config: LeagueConfig, matchday: number, indexInRound: number): string {
  if (config.kind === "cup") {
    const wednesday =
      matchday <= config.played
        ? LAST_CUP_MATCHDAY - (config.played - matchday) * 21 * DAY
        : CUP_JANUARY[Math.min(matchday - config.played - 1, CUP_JANUARY.length - 1)];
    const offset = config.code === "UCL" ? (indexInRound % 2 === 0 ? -DAY : 0) : DAY; // CL Tue/Wed, others Thu
    return isoDate(wednesday + offset);
  }
  const sunday = LAST_MATCHDAY + (matchday - config.played) * 7 * DAY;
  return isoDate(indexInRound % 2 === 0 ? sunday - DAY : sunday);
}

function buildSeason(config: LeagueConfig): SeasonData {
  const random = rng(hash(config.code + SEASON));
  const teams: Team[] = config.teams.map(([name, nameEl, initials]) => ({
    slug: slugify(name),
    name,
    nameEl,
    initials: initials ?? initialsFor(name),
  }));
  const n = teams.length;
  // Strength from 1.0 (favourite) down to ~0.2, with a little noise.
  const strength = teams.map((_, i) => 1 - (i / n) * 0.8 + (random() - 0.5) * 0.06);

  const roundCounter = new Map<number, number>();
  const fixtures = config.kind === "cup" ? leaguePhaseSchedule(n, random) : schedule(n, random);
  const matches: SeasonData["matches"] = fixtures.map((f) => {
    const idx = roundCounter.get(f.matchday) ?? 0;
    roundCounter.set(f.matchday, idx + 1);
    const base = {
      matchday: f.matchday,
      homeIdx: f.home,
      awayIdx: f.away,
      home: teams[f.home],
      away: teams[f.away],
      date: matchDate(config, f.matchday, idx),
      kickoff: KICKOFFS[idx % KICKOFFS.length],
    };
    if (f.matchday > config.played) return base;
    const diff = strength[f.home] - strength[f.away];
    const homeGoals = poisson(Math.max(0.25, 1.4 + 2.4 * diff), random);
    const awayGoals = poisson(Math.max(0.2, 1.1 - 2.4 * diff), random);
    return { ...base, homeGoals, awayGoals };
  });

  const table = teams.map((team) => ({
    team,
    played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0,
    results: [] as Result[],
  }));
  for (const m of matches) {
    if (m.homeGoals === undefined || m.awayGoals === undefined) continue;
    const sides: Array<[number, number, number]> = [
      [m.homeIdx, m.homeGoals, m.awayGoals],
      [m.awayIdx, m.awayGoals, m.homeGoals],
    ];
    for (const [idx, gf, ga] of sides) {
      const row = table[idx];
      row.played++;
      row.goalsFor += gf;
      row.goalsAgainst += ga;
      const res: Result = gf > ga ? "W" : gf === ga ? "D" : "L";
      if (res === "W") row.won++;
      else if (res === "D") row.drawn++;
      else row.lost++;
      row.results.push(res);
    }
  }

  const sorted = table
    .map((r) => ({
      ...r,
      points: r.won * 3 + r.drawn,
      goalDifference: r.goalsFor - r.goalsAgainst,
    }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.name.localeCompare(b.team.name),
    );

  const standings: StandingRow[] = sorted.map((r, i) => {
    const position = i + 1;
    const zone = zoneFor(config, position, n);
    return {
      position,
      team: r.team,
      played: r.played,
      won: r.won,
      drawn: r.drawn,
      lost: r.lost,
      goalsFor: r.goalsFor,
      goalsAgainst: r.goalsAgainst,
      goalDifference: r.goalDifference,
      points: r.points,
      form: r.results.slice(-5),
      zone,
    };
  });

  const league: League = {
    code: config.code,
    kind: config.kind,
    uefaRank: config.uefaRank,
    name: config.name,
    country: config.country,
    season: SEASON,
    matchday: config.played,
    updatedAt: isoDate(LAST_MATCHDAY),
    sample: true,
  };
  return { league, config, teams, matches, standings };
}

const cache = new Map<LeagueCode, SeasonData>();
function season(code: LeagueCode): SeasonData | null {
  const cached = cache.get(code);
  if (cached) return cached;
  const config = LEAGUES.find((l) => l.code === code);
  if (!config) return null;
  const data = buildSeason(config);
  cache.set(code, data);
  return data;
}

function emptySplit(): SplitStats {
  return { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
}

function stripInternal(m: SeasonData["matches"][number]): Match {
  const { date, kickoff, home, away, homeGoals, awayGoals } = m;
  return { date, kickoff, home, away, homeGoals, awayGoals };
}

// ---------- provider

export const mockProvider: DataProvider = {
  prerenderAllTeams: true,
  source: "sample",

  async getLeagues() {
    return ok(FEATURED.map((l) => season(l.code)!.league));
  },

  async getLeague(code) {
    return ok(season(code)?.league ?? null);
  },

  async getStandings(code) {
    return ok(season(code)?.standings ?? []);
  },

  async getTeam(code, slug) {
    return ok(sampleTeam(code, slug));
  },

  // The sample season stops in December, before the knockout phase starts.
  async getKnockout() {
    return ok([]);
  },
};

/** Sample data never changes, so it is never degraded. */
function ok<T>(value: T): Fetched<T> {
  return { value, degraded: false };
}

function sampleTeam(code: LeagueCode, slug: string): TeamDetail | null {
  const data = season(code);
  if (!data) return null;
  const row = data.standings.find((r) => r.team.slug === slug);
  if (!row) return null;

  const own = data.matches.filter((m) => m.home.slug === slug || m.away.slug === slug);
  const played = own.filter((m) => m.homeGoals !== undefined);
  const recent = played.slice(-5).reverse().map(stripInternal);
  const upcoming = own
    .filter((m) => m.homeGoals === undefined)
    .slice(0, 3)
    .map(stripInternal);

  const home = emptySplit();
  const away = emptySplit();
  for (const m of played) {
    const isHome = m.home.slug === slug;
    const split = isHome ? home : away;
    const gf = (isHome ? m.homeGoals : m.awayGoals)!;
    const ga = (isHome ? m.awayGoals : m.homeGoals)!;
    split.played++;
    split.goalsFor += gf;
    split.goalsAgainst += ga;
    if (gf > ga) { split.won++; split.points += 3; }
    else if (gf === ga) { split.drawn++; split.points += 1; }
    else split.lost++;
  }

  return { league: data.league, row, recent, upcoming, home, away } satisfies TeamDetail;
}
