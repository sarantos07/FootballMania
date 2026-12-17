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
  | "GRE";

export type Zone = "CL" | "EL" | "REL" | null;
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
}

export interface League {
  code: LeagueCode;
  /** Position in the UEFA association (country) ranking. */
  uefaRank: number;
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
}

/**
 * The contract every data source implements. The mock provider fills it with
 * generated sample data; a real API provider can replace it later without
 * touching the UI.
 */
export interface DataProvider {
  getLeagues(): Promise<League[]>;
  getLeague(code: LeagueCode): Promise<League | null>;
  getStandings(code: LeagueCode): Promise<StandingRow[]>;
  getTeam(code: LeagueCode, slug: string): Promise<TeamDetail | null>;
  /**
   * Whether every team page may be prerendered at build time. False for
   * metered APIs: team pages are then rendered (and cached) on first visit.
   */
  readonly prerenderAllTeams: boolean;
  /** Where the data comes from, shown in the footer. */
  readonly source: "sample" | "highlightly";
}
