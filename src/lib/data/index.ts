import { hasFootballDataKey, withFootballData } from "./footballdata";
import { hasHighlightlyKey, highlightlyProvider } from "./highlightly";
import { mockProvider } from "./mock";
import type { DataProvider } from "./types";

/**
 * The active data source (see .env.example): football-data.org for the
 * competitions its free plan covers when FOOTBALL_DATA_KEY is set; Highlightly
 * for the rest when HIGHLIGHTLY_API_KEY is set; otherwise the sample season.
 */
const base: DataProvider = hasHighlightlyKey() ? highlightlyProvider : mockProvider;
export const data: DataProvider = hasFootballDataKey() ? withFootballData(base) : base;

export * from "./types";
export { FEATURED, FEATURED_CODES, LEAGUES, LEAGUE_CODES, isLeagueCode } from "./leagues";
