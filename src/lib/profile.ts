import type { ProfilePart } from "./data/queries";
import type { League, Match, Result } from "./data/types";

/** A match of the team in one of its competitions. */
export type ProfileMatch = Match & { competition: League; teamSlug: string };

function listed(parts: ProfilePart[], pick: "recent" | "upcoming"): ProfileMatch[] {
  return parts.flatMap((p) => (p.detail?.[pick] ?? []).map((m) => ({ ...m, competition: p.league, teamSlug: p.row.team.slug })));
}

/** The team's result in a played match. */
export function resultOf(m: ProfileMatch): Result {
  const isHome = m.home.slug === m.teamSlug;
  const gf = (isHome ? m.homeGoals : m.awayGoals) ?? 0;
  const ga = (isHome ? m.awayGoals : m.homeGoals) ?? 0;
  return gf > ga ? "W" : gf === ga ? "D" : "L";
}

/** The last 5 and next 5 matches across every competition, and the form (oldest first). */
export function profileMatches(parts: ProfilePart[]) {
  const when = (m: ProfileMatch) => `${m.date} ${m.kickoff}`;
  const recent = listed(parts, "recent").sort((a, b) => when(b).localeCompare(when(a))).slice(0, 5);
  const upcoming = listed(parts, "upcoming").sort((a, b) => when(a).localeCompare(when(b))).slice(0, 5);
  return { recent, upcoming, form: recent.map(resultOf).reverse() };
}
