import { hasHighlightlyKey, highlightlyProvider } from "./highlightly";
import { mockProvider } from "./mock";
import type { DataProvider } from "./types";

/**
 * The active data source: Highlightly when HIGHLIGHTLY_API_KEY is set (see
 * .env.example), otherwise the generated sample season.
 */
export const data: DataProvider = hasHighlightlyKey() ? highlightlyProvider : mockProvider;

export * from "./types";
export { LEAGUES, LEAGUE_CODES, isLeagueCode } from "./leagues";
