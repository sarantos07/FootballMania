import { FEATURED, type LeagueCode, type Squad } from "@/lib/data";
import { coveredByFootballData } from "@/lib/data/footballdata";
import { getSquads, getStandings, sameTeam } from "@/lib/data/queries";
import { teamName, type Lang } from "@/lib/i18n";

export type PositionGroup = "GK" | "DEF" | "MID" | "FWD";

export interface GamePlayer {
  name: string;
  nationality: string;
  position: PositionGroup;
  born: string; // ISO date
  league: string;
  club: string;
}

/** football-data.org positions (free plan: only these four). */
const POSITIONS: Record<string, PositionGroup> = { Goalkeeper: "GK", Defence: "DEF", Midfield: "MID", Offence: "FWD" };

/** football-data.org country names that are not ISO regions, or are spelt differently. */
const ALIASES: Record<string, string> = {
  "Congo DR": "CD",
  "DR Congo": "CD",
  USA: "US",
  "United States": "US",
  "Ivory Coast": "CI",
  "Czech Republic": "CZ",
  "Bosnia-Herzegovina": "BA",
  Turkey: "TR",
  "South Korea": "KR",
  "Korea Republic": "KR",
  "Cape Verde Islands": "CV",
  "Cape Verde": "CV",
};
const HOME_NATIONS: Record<string, Record<Lang, string>> = {
  England: { el: "Αγγλία", en: "England" },
  Scotland: { el: "Σκωτία", en: "Scotland" },
  Wales: { el: "Ουαλία", en: "Wales" },
  "Northern Ireland": { el: "Βόρεια Ιρλανδία", en: "Northern Ireland" },
  Netherlands: { el: "Ολλανδία", en: "Netherlands" },
  "Congo DR": { el: "ΛΔ Κονγκό", en: "DR Congo" },
  "DR Congo": { el: "ΛΔ Κονγκό", en: "DR Congo" },
};

let regionCodes: Map<string, string> | null = null;
/** English country name → ISO region code, built from the runtime's own region names. */
function regionCode(name: string): string | undefined {
  if (!regionCodes) {
    regionCodes = new Map();
    const en = new Intl.DisplayNames(["en"], { type: "region" });
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const label = en.of(code);
        if (label && label !== code) regionCodes.set(label, code);
      }
  }
  return ALIASES[name] ?? regionCodes.get(name);
}

function country(name: string, lang: Lang): string {
  const home = HOME_NATIONS[name];
  if (home) return home[lang];
  const code = regionCode(name);
  return code ? (new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? name) : name;
}

/** How many clubs from the top of each table: their players are the ones people know. */
const TOP = 8;

/**
 * Players of the clubs near the top of the leagues with squads (football-data.org).
 * Squads are cached for hours; on a cold cache this costs one request per league,
 * made one at a time (10 requests a minute on the free plan).
 */
export async function gamePlayers(lang: Lang): Promise<GamePlayer[]> {
  const codes: LeagueCode[] = FEATURED.filter((l) => l.kind === "league" && coveredByFootballData(l.code)).map((l) => l.code);
  // Every squad before any table: if the limit is hit, only the "top clubs" filter is lost.
  const loaded: Array<{ code: LeagueCode; squads: Squad[] }> = [];
  for (const code of codes) loaded.push({ code, squads: await getSquads(code) });
  const out: GamePlayer[] = [];
  for (const { code, squads } of loaded) {
    if (!squads.length) continue;
    const rows = await getStandings(code).catch(() => []);
    const league = FEATURED.find((l) => l.code === code)!.name;
    for (const { team, players } of squads) {
      const row = rows.find((r) => sameTeam(r.team, team));
      // No row (the table came from another source, or not at all): keep the club.
      if (row && row.position > TOP) continue;
      for (const p of players) {
        const position = p.position && POSITIONS[p.position];
        if (!position || !p.nationality || !p.dateOfBirth) continue;
        out.push({ name: p.name, nationality: country(p.nationality, lang), position, born: p.dateOfBirth, league, club: teamName(row?.team ?? team, lang) });
      }
    }
  }
  return out;
}
