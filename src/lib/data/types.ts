export type LeagueCode =
  | "ENG"
  | "ITA"
  | "ESP"
  | "GER"
  | "FRA"
  | "POR"
  | "BEL"
  | "NED"
  | "TUR"
  | "GRE"
  // Other UEFA top flights
  | "ALB"
  | "AND"
  | "ARM"
  | "AUT"
  | "AZE"
  | "BLR"
  | "BIH"
  | "BUL"
  | "CRO"
  | "CYP"
  | "CZE"
  | "DEN"
  | "EST"
  | "FRO"
  | "FIN"
  | "GEO"
  | "GIB"
  | "HUN"
  | "ISL"
  | "ISR"
  | "KAZ"
  | "KOS"
  | "LVA"
  | "LTU"
  | "LUX"
  | "MLT"
  | "MDA"
  | "MNE"
  | "MKD"
  | "NIR"
  | "NOR"
  | "POL"
  | "IRL"
  | "ROU"
  | "RUS"
  | "SMR"
  | "SCO"
  | "SRB"
  | "SVK"
  | "SVN"
  | "SWE"
  | "SUI"
  | "UKR"
  | "WAL"
  // UEFA club competitions
  | "UCL"
  | "UEL"
  | "UECL";

/**
 * Table zones. Leagues: European places and relegation. UEFA competitions'
 * league phase: straight to the round of 16, knockout play-offs, eliminated.
 */
export type Zone = "CL" | "EL" | "REL" | "R16" | "PO" | "OUT" | null;

/** A domestic league, or a UEFA club competition (league phase + knockout). */
export type CompetitionKind = "league" | "cup";
export type Result = "W" | "D" | "L";

export interface Team {
  slug: string;
  name: string;
  /** Optional native/Greek display name, used when the UI language is Greek. */
  nameEl?: string;
  initials: string;
  /** Provider's own team id (real APIs only). */
  id?: number;
  /** Crest image URL (real APIs only); initials are shown when absent. */
  logo?: string;
  /** Set when the team comes from football-data.org: its ids differ from Highlightly's. */
  provider?: "football-data";
  /** Other names of the team (e.g. the full name), for matching across sources. */
  aliases?: string[];
}

export interface League {
  code: LeagueCode;
  kind: CompetitionKind;
  /** Position in the UEFA association (country) ranking; null for UEFA competitions. */
  uefaRank: number | null;
  name: string;
  country: { el: string; en: string };
  season: string;
  matchday: number;
  /** ISO date of the latest data update. */
  updatedAt: string;
  /** True when the numbers are generated sample data, not real results. */
  sample?: boolean;
}

export interface StandingRow {
  position: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Last five results, oldest first. */
  form: Result[];
  zone: Zone;
}

export interface Match {
  date: string; // ISO date, e.g. 2026-12-13
  kickoff: string; // HH:mm local time
  home: Team;
  away: Team;
  homeGoals?: number;
  awayGoals?: number;
}

export interface SplitStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface TeamDetail {
  league: League;
  row: StandingRow;
  recent: Match[]; // newest first
  upcoming: Match[]; // soonest first
  home: SplitStats;
  away: SplitStats;
  /** The team's matches couldn't be fetched; recent/upcoming/form are empty. */
  matchesUnavailable?: boolean;
}

/** Club facts beyond the tables (football-data.org only). */
export interface ClubInfo {
  /** Country name in English, e.g. "Scotland". */
  country?: string;
  venue?: string;
  founded?: number;
  coach?: string;
}

/** A club's current squad (football-data.org only). */
export interface Squad {
  team: Team;
  players: Array<{ name: string; position?: string; nationality?: string; dateOfBirth?: string }>;
}

/**
 * The contract every data source implements. The mock provider fills it with
 * generated sample data; a real API provider can replace it later without
 * touching the UI.
 */
export type KnockoutRoundKey = "R32" | "R16" | "QF" | "SF" | "F";

/** One knockout pairing over one or two legs. `a` hosted the first leg. */
export interface Tie {
  a: Team;
  b: Team;
  legs: Match[]; // in date order
  /** Aggregate over the finished legs; absent before the first leg is played. */
  aggA?: number;
  aggB?: number;
  /** Set once every leg is played. */
  winner?: "a" | "b";
  /** Decided on penalties (score of the shoot-out, a first). */
  penalties?: [number, number];
}

export interface KnockoutRound {
  key: KnockoutRoundKey;
  ties: Tie[];
}

/**
 * A provider result. `degraded` means the live source failed and this is a
 * fallback (sample data or partial data): callers should cache it only briefly
 * so the live data comes back as soon as the source recovers.
 */
export interface Fetched<T> {
  value: T;
  degraded: boolean;
}

export interface DataProvider {
  getLeagues(): Promise<Fetched<League[]>>;
  getLeague(code: LeagueCode): Promise<Fetched<League | null>>;
  getStandings(code: LeagueCode): Promise<Fetched<StandingRow[]>>;
  /** Resolves to null only when the team does not exist; throws when no data can be loaded. */
  getTeam(code: LeagueCode, slug: string): Promise<Fetched<TeamDetail | null>>;
  /** Knockout rounds of a UEFA competition, earliest first; empty for leagues or before the draw. */
  getKnockout(code: LeagueCode): Promise<Fetched<KnockoutRound[]>>;
  /** Stadium, coach, country...; null when the source has none. */
  getClub?(code: LeagueCode, team: Team): Promise<ClubInfo | null>;
  /** This season's squads of a competition's teams; empty when the source has none. */
  getSquads?(code: LeagueCode): Promise<Squad[]>;
  /**
   * Whether every team page may be prerendered at build time. False for
   * metered APIs: team pages are then rendered (and cached) on first visit.
   */
  readonly prerenderAllTeams: boolean;
  /** Where the data comes from, shown in the footer. */
  readonly source: "sample" | "highlightly" | "football-data" | "football-data+highlightly";
}
