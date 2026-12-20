import { LEAGUES, isLeagueCode } from "@/lib/data/leagues";
import { getKnockout, getLeague, getProfile, getStandings } from "@/lib/data/queries";
import { buildIndex } from "@/lib/data/searchIndex";
import type { LeagueCode, Match, Team } from "@/lib/data/types";
import { t, type Lang } from "@/lib/i18n";
import { paths } from "@/lib/paths";
import { profileMatches } from "@/lib/profile";
import type { FunctionDeclaration } from "./gemini";

/*
 * What Ballzy's agent can look up: the same cached data the pages show, so a
 * question costs no more data requests than opening those pages.
 */

export const TOOLS: FunctionDeclaration[] = [
  {
    name: "list_competitions",
    description:
      "All 57 competitions: code, name, country, kind (league or UEFA cup) and whether it is one of the 13 featured ones. The 44 non-featured leagues are the other UEFA top flights.",
  },
  {
    name: "get_standings",
    description:
      "The table of a competition by code (e.g. ENG, GRE, UCL). Featured competitions are free. A non-featured league (more: true in list_competitions) costs scarce API requests: call it ONLY when the user explicitly asks about that league or one of its teams.",
    parameters: { type: "object", properties: { code: { type: "string", description: "Competition code" } }, required: ["code"] },
  },
  {
    name: "find_team",
    description:
      "Finds teams of the 13 featured competitions by name, in Greek or English (accents and case ignored). Returns their competition code and slug for get_team_profile. Teams of the other leagues: use get_standings of that league instead.",
    parameters: { type: "object", properties: { query: { type: "string", description: "Part of the team name" } }, required: ["query"] },
  },
  {
    name: "get_team_profile",
    description:
      "One team's profile across all its competitions: positions, points, record, last 5 and next 5 matches, form, stadium, coach.",
    parameters: {
      type: "object",
      properties: { code: { type: "string", description: "Competition code" }, slug: { type: "string", description: "Team slug" } },
      required: ["code", "slug"],
    },
  },
  {
    name: "get_knockout",
    description: "The knockout rounds of a UEFA competition (UCL, UEL, UECL): ties, aggregate scores, winners. Empty before the draw.",
    parameters: { type: "object", properties: { code: { type: "string", description: "UCL, UEL or UECL" } }, required: ["code"] },
  },
];

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function teamOut(team: Team, lang: Lang, code: LeagueCode) {
  return { name: team.name, ...(team.nameEl ? { nameEl: team.nameEl } : {}), url: paths.team(lang, code, team.slug) };
}

function matchOut(m: Match & { competition?: { name: string; code: LeagueCode }; teamSlug?: string }, lang: Lang) {
  const isHome = m.home.slug === m.teamSlug;
  const opponent = isHome ? m.away : m.home;
  const played = m.homeGoals !== undefined && m.awayGoals !== undefined;
  return {
    date: m.date,
    kickoff: m.kickoff,
    competition: m.competition?.name,
    venue: isHome ? "home" : "away",
    opponent: m.competition ? teamOut(opponent, lang, m.competition.code) : opponent.name,
    ...(played ? { score: isHome ? `${m.homeGoals}-${m.awayGoals}` : `${m.awayGoals}-${m.homeGoals}` } : {}),
  };
}

function codeArg(args: Record<string, unknown>): LeagueCode {
  const code = String(args.code ?? "").toUpperCase();
  if (!isLeagueCode(code)) throw new Error(`unknown competition code ${code}`);
  return code;
}

/** Runs one tool call; errors are returned to the model as { error }. */
export async function runTool(name: string, args: Record<string, unknown>, lang: Lang): Promise<unknown> {
  const dict = t(lang);
  try {
    switch (name) {
      case "list_competitions":
        return LEAGUES.map((l) => ({
          code: l.code,
          name: l.name,
          country: l.country[lang],
          kind: l.kind === "cup" ? "UEFA cup" : "league",
          more: !!l.more,
          url: paths.league(lang, l.code),
        }));

      case "get_standings": {
        const code = codeArg(args);
        const [league, rows] = await Promise.all([getLeague(code), getStandings(code)]);
        return {
          competition: league?.name,
          season: league?.season,
          sampleData: !!league?.sample,
          url: paths.league(lang, code),
          rows: rows.map((r) => ({
            position: r.position,
            team: { ...teamOut(r.team, lang, code), slug: r.team.slug },
            played: r.played,
            won: r.won,
            drawn: r.drawn,
            lost: r.lost,
            goals: `${r.goalsFor}:${r.goalsAgainst}`,
            points: r.points,
            ...(r.zone ? { zone: dict.zones[r.zone] } : {}),
          })),
        };
      }

      case "find_team": {
        const q = fold(String(args.query ?? "")).trim();
        if (!q) return [];
        const { teams } = await buildIndex();
        return teams
          .filter((tm) => [tm.name, tm.nameEl, tm.fullName].some((n) => n && fold(n).includes(q)))
          .slice(0, 5)
          .map((tm) => ({ name: tm.name, nameEl: tm.nameEl, competition: tm.league, code: tm.code, slug: tm.slug, url: paths.team(lang, tm.code, tm.slug) }));
      }

      case "get_team_profile": {
        const code = codeArg(args);
        const profile = await getProfile(code, String(args.slug ?? ""));
        if (!profile) return { error: "team not found in that competition; use find_team or get_standings for its slug" };
        const { parts, club } = profile;
        const main = parts[0];
        const { recent, upcoming, form } = profileMatches(parts);
        return {
          team: teamOut(main.row.team, lang, main.league.code),
          club,
          sampleData: parts.some((p) => p.league.sample),
          competitions: parts.map((p) => ({
            competition: p.league.name,
            code: p.league.code,
            url: paths.league(lang, p.league.code),
            position: p.row.position,
            points: p.row.points,
            played: p.row.played,
            record: `${p.row.won}W ${p.row.drawn}D ${p.row.lost}L`,
            goals: `${p.row.goalsFor}:${p.row.goalsAgainst}`,
            ...(p.row.zone ? { zone: dict.zones[p.row.zone] } : {}),
          })),
          formOldestFirst: form.join(""),
          last5: recent.map((m) => matchOut(m, lang)),
          next5: upcoming.map((m) => matchOut(m, lang)),
        };
      }

      case "get_knockout": {
        const code = codeArg(args);
        const rounds = await getKnockout(code);
        return rounds.map((r) => ({
          round: r.key,
          ties: r.ties.map((tie) => ({
            teams: [tie.a.name, tie.b.name],
            ...(tie.aggA !== undefined ? { aggregate: `${tie.aggA}-${tie.aggB}` } : {}),
            ...(tie.winner ? { winner: tie.winner === "a" ? tie.a.name : tie.b.name } : {}),
            legs: tie.legs.map((m) => ({ date: m.date, home: m.home.name, away: m.away.name, ...(m.homeGoals !== undefined ? { score: `${m.homeGoals}-${m.awayGoals}` } : {}) })),
          })),
        }));
      }

      default:
        return { error: `unknown tool ${name}` };
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
