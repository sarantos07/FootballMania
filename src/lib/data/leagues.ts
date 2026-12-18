import type { CompetitionKind, LeagueCode, Zone } from "./types";

export interface LeagueConfig {
  code: LeagueCode;
  kind: CompetitionKind;
  /** UEFA association ranking; null for UEFA competitions. */
  uefaRank: number | null;
  name: string;
  country: { el: string; en: string };
  /** Matchdays already played in the sample season. */
  played: number;
  /**
   * Leagues: places that lead to each zone. Approximate: real qualification
   * rules change every season (coefficients, cup winners, play-off formats).
   * UEFA competitions use the fixed league-phase rules in zoneFor() instead.
   */
  zones?: { cl: number; el: number; rel: number };
  /** How the league is found in the real API: country and accepted league names. */
  api: {
    country: string;
    names: string[];
    id?: number;
    /** Greek display names keyed by the API's team name. */
    nameEl?: Record<string, string>;
  };
  /** Teams in rough order of strength; [name, Greek name?, initials?]. */
  teams: Array<[string, string?, string?]>;
}

/** Greek display names of Greek clubs, keyed by the API's team name. */
const GREEK_CLUBS: Record<string, string> = {
  Panathinaikos: "Παναθηναϊκός",
  "AEK Athens FC": "ΑΕΚ",
  "Olympiakos Piraeus": "Ολυμπιακός",
  PAOK: "ΠΑΟΚ",
  "Aris Thessaloniki": "Άρης",
  "OFI Crete": "ΟΦΗ",
  Kifisia: "Κηφισιά",
  Kalamata: "Καλαμάτα",
  Panetolikos: "Παναιτωλικός",
  "Iraklis 1908": "Ηρακλής",
  "Asteras Tripolis": "Αστέρας Τρίπολης",
  Levadiakos: "Λεβαδειακός",
  Atromitos: "Ατρόμητος",
  "Volos NFC": "Βόλος",
  AEL: "ΑΕΛ",
  Panserraikos: "Πανσερραϊκός",
};

/** Top 10 of the UEFA association ranking (as of 10 Dec 2026), then the 3 UEFA club competitions. */
export const LEAGUES: LeagueConfig[] = [
  {
    code: "ENG",
    kind: "league",
    uefaRank: 1,
    name: "Premier League",
    country: { el: "Αγγλία", en: "England" },
    played: 16,
    zones: { cl: 4, el: 1, rel: 3 },
    api: { country: "England", id: 33973, names: ["Premier League"] },
    teams: [
      ["Arsenal"], ["Liverpool"], ["Manchester City", undefined, "MC"], ["Chelsea"],
      ["Aston Villa"], ["Newcastle"], ["Tottenham"], ["Brighton"],
      ["Manchester United", undefined, "MU"], ["Nottingham Forest"], ["Bournemouth"],
      ["Fulham"], ["Brentford"], ["Crystal Palace"], ["West Ham"], ["Everton"],
      ["Leeds United"], ["Sunderland"], ["Burnley"], ["Wolverhampton"],
    ],
  },
  {
    code: "ITA",
    kind: "league",
    uefaRank: 2,
    name: "Serie A",
    country: { el: "Ιταλία", en: "Italy" },
    played: 15,
    zones: { cl: 4, el: 1, rel: 3 },
    api: { country: "Italy", id: 115669, names: ["Serie A"] },
    teams: [
      ["Inter"], ["Napoli"], ["Juventus"], ["Milan"], ["Atalanta"], ["Roma"],
      ["Como"], ["Bologna"], ["Lazio"], ["Fiorentina"], ["Torino"], ["Udinese"],
      ["Genoa"], ["Sassuolo"], ["Cagliari"], ["Parma"], ["Lecce"],
      ["Cremonese"], ["Pisa"], ["Verona"],
    ],
  },
  {
    code: "ESP",
    kind: "league",
    uefaRank: 3,
    name: "La Liga",
    country: { el: "Ισπανία", en: "Spain" },
    played: 16,
    zones: { cl: 4, el: 1, rel: 3 },
    api: { country: "Spain", id: 119924, names: ["La Liga", "LaLiga", "Primera Division", "LaLiga EA Sports"] },
    teams: [
      ["Real Madrid"], ["Barcelona"], ["Atlético Madrid"], ["Villarreal"],
      ["Athletic Club"], ["Real Betis"], ["Real Sociedad"], ["Celta Vigo"],
      ["Sevilla"], ["Valencia"], ["Osasuna"], ["Getafe"], ["Rayo Vallecano"],
      ["Espanyol"], ["Girona"], ["Mallorca"], ["Alavés"], ["Elche"],
      ["Levante"], ["Real Oviedo"],
    ],
  },
  {
    code: "GER",
    kind: "league",
    uefaRank: 4,
    name: "Bundesliga",
    country: { el: "Γερμανία", en: "Germany" },
    played: 14,
    zones: { cl: 4, el: 1, rel: 2 },
    api: { country: "Germany", id: 67162, names: ["Bundesliga"] },
    teams: [
      ["Bayern München"], ["Bayer Leverkusen"], ["Borussia Dortmund"],
      ["RB Leipzig"], ["Eintracht Frankfurt"], ["VfB Stuttgart"],
      ["SC Freiburg"], ["TSG Hoffenheim"], ["Werder Bremen"], ["VfL Wolfsburg"],
      ["Mönchengladbach"], ["Union Berlin"], ["Mainz 05"], ["FC Augsburg"],
      ["1. FC Köln", undefined, "KÖ"], ["Hamburger SV"], ["Heidenheim"], ["St. Pauli"],
    ],
  },
  {
    code: "FRA",
    kind: "league",
    uefaRank: 5,
    name: "Ligue 1",
    country: { el: "Γαλλία", en: "France" },
    played: 15,
    zones: { cl: 3, el: 1, rel: 2 },
    api: { country: "France", id: 52695, names: ["Ligue 1"] },
    teams: [
      ["Paris Saint-Germain", undefined, "PS"], ["Marseille"], ["Monaco"],
      ["Lille"], ["Lyon"], ["Nice"], ["Lens"], ["Rennes"], ["Strasbourg"],
      ["Toulouse"], ["Brest"], ["Nantes"], ["Auxerre"], ["Angers"],
      ["Le Havre"], ["Lorient"], ["Paris FC"], ["Metz"],
    ],
  },
  {
    code: "POR",
    kind: "league",
    uefaRank: 6,
    name: "Primeira Liga",
    country: { el: "Πορτογαλία", en: "Portugal" },
    played: 14,
    zones: { cl: 2, el: 1, rel: 2 },
    api: { country: "Portugal", id: 80778, names: ["Primeira Liga", "Liga Portugal", "Liga Portugal Betclic"] },
    teams: [
      ["Porto"], ["Sporting CP"], ["Benfica"], ["Braga"], ["Vitória SC"],
      ["Famalicão"], ["Gil Vicente"], ["Moreirense"], ["Estoril"], ["Rio Ave"],
      ["Casa Pia"], ["Arouca"], ["Santa Clara"], ["Nacional"],
      ["Estrela Amadora"], ["Tondela"], ["Alverca"], ["AVS"],
    ],
  },
  {
    code: "BEL",
    kind: "league",
    uefaRank: 7,
    name: "Pro League",
    country: { el: "Βέλγιο", en: "Belgium" },
    played: 18,
    zones: { cl: 1, el: 1, rel: 1 },
    api: { country: "Belgium", id: 123328, names: ["Pro League", "Jupiler Pro League", "First Division A"] },
    teams: [
      ["Club Brugge"], ["Union SG", undefined, "US"], ["Anderlecht"], ["Genk"],
      ["Gent"], ["Antwerp"], ["Standard Liège"], ["Mechelen"], ["Westerlo"],
      ["Sint-Truiden"], ["Charleroi"], ["OH Leuven", undefined, "OH"],
      ["Cercle Brugge"], ["Zulte Waregem"], ["Dender"], ["La Louvière"],
    ],
  },
  {
    code: "NED",
    kind: "league",
    uefaRank: 8,
    name: "Eredivisie",
    country: { el: "Ολλανδία", en: "Netherlands" },
    played: 15,
    zones: { cl: 2, el: 1, rel: 2 },
    api: { country: "Netherlands", id: 75672, names: ["Eredivisie"] },
    teams: [
      ["PSV", undefined, "PV"], ["Feyenoord"], ["Ajax"], ["AZ"], ["FC Twente", undefined, "TW"],
      ["FC Utrecht", undefined, "UT"], ["NEC"], ["Go Ahead Eagles"], ["Heerenveen"],
      ["Sparta Rotterdam"], ["FC Groningen", undefined, "GR"], ["PEC Zwolle"],
      ["Fortuna Sittard"], ["Heracles"], ["NAC Breda"], ["Excelsior"],
      ["Telstar"], ["FC Volendam", undefined, "VO"],
    ],
  },
  {
    code: "TUR",
    kind: "league",
    uefaRank: 9,
    name: "Süper Lig",
    country: { el: "Τουρκία", en: "Türkiye" },
    played: 16,
    zones: { cl: 2, el: 1, rel: 3 },
    api: { country: "Turkey", id: 173537, names: ["Süper Lig", "Super Lig", "Trendyol Süper Lig"] },
    teams: [
      ["Galatasaray", undefined, "GS"], ["Fenerbahçe", undefined, "FB"],
      ["Beşiktaş", undefined, "BJ"], ["Trabzonspor"], ["Başakşehir"],
      ["Samsunspor"], ["Göztepe"], ["Kasımpaşa"], ["Rizespor"], ["Alanyaspor"],
      ["Konyaspor"], ["Antalyaspor"], ["Kayserispor"], ["Gaziantep"],
      ["Eyüpspor"], ["Kocaelispor"], ["Gençlerbirliği"], ["Karagümrük"],
    ],
  },
  {
    code: "GRE",
    kind: "league",
    uefaRank: 10,
    name: "Super League",
    country: { el: "Ελλάδα", en: "Greece" },
    played: 13,
    zones: { cl: 1, el: 1, rel: 2 },
    api: {
      country: "Greece", id: 168431,
      names: ["Super League 1", "Super League"],
      nameEl: GREEK_CLUBS,
    },
    teams: [
      ["Olympiacos", "Ολυμπιακός"], ["AEK", "ΑΕΚ"], ["PAOK", "ΠΑΟΚ"],
      ["Panathinaikos", "Παναθηναϊκός", "PAO"], ["Aris", "Άρης"], ["OFI", "ΟΦΗ"],
      ["Volos", "Βόλος"], ["Atromitos", "Ατρόμητος"],
      ["Asteras Tripolis", "Αστέρας Τρίπολης"], ["Panetolikos", "Παναιτωλικός", "PNE"],
      ["Levadiakos", "Λεβαδειακός"], ["Kifisia", "Κηφισιά"], ["AEL", "ΑΕΛ"],
      ["Panserraikos", "Πανσερραϊκός", "PSE"],
    ],
  },
  {
    code: "UCL",
    kind: "cup",
    uefaRank: null,
    name: "Champions League",
    country: { el: "Ευρώπη", en: "Europe" },
    played: 6,
    api: { country: "World", id: 2486, names: ["UEFA Champions League"], nameEl: GREEK_CLUBS },
    teams: [
      ["Real Madrid"], ["Barcelona"], ["Paris Saint Germain", undefined, "PSG"], ["Bayern Munich"], ["Arsenal"],
      ["Liverpool"], ["Manchester City"], ["Inter"], ["Atlético Madrid"], ["Bayer Leverkusen"],
      ["Borussia Dortmund", undefined, "BVB"], ["Chelsea"], ["Napoli"], ["Juventus"], ["AC Milan", undefined, "MIL"],
      ["Benfica"], ["Sporting CP", undefined, "SCP"], ["Porto"], ["PSV Eindhoven", undefined, "PSV"], ["Feyenoord"],
      ["Ajax"], ["Marseille"], ["Monaco"], ["Galatasaray"], ["Fenerbahce"],
      ["Club Brugge KV", undefined, "CB"], ["Union Saint-Gilloise", undefined, "USG"],
      ["Olympiakos Piraeus", "Ολυμπιακός", "OLY"], ["Celtic"], ["Shakhtar Donetsk"],
      ["Red Bull Salzburg", undefined, "RBS"], ["Slavia Praha"], ["Dinamo Zagreb"], ["Young Boys"],
      ["FK Crvena zvezda", undefined, "CZV"], ["FC Copenhagen", undefined, "FCK"],
    ],
  },
  {
    code: "UEL",
    kind: "cup",
    uefaRank: null,
    name: "Europa League",
    country: { el: "Ευρώπη", en: "Europe" },
    played: 6,
    api: { country: "World", id: 3337, names: ["UEFA Europa League"], nameEl: GREEK_CLUBS },
    teams: [
      ["Tottenham"], ["Aston Villa"], ["Roma"], ["Lazio"], ["Real Sociedad"], ["Villarreal"],
      ["Eintracht Frankfurt"], ["VfB Stuttgart", undefined, "VFB"], ["Lyon"], ["Lille"], ["Nice"], ["Braga"],
      ["AZ Alkmaar", undefined, "AZ"], ["FC Twente", undefined, "TWE"], ["Besiktas"], ["Trabzonspor"],
      ["Anderlecht"], ["Genk"], ["PAOK", "ΠΑΟΚ"], ["Panathinaikos", "Παναθηναϊκός", "PAO"], ["Rangers"],
      ["Ferencvarosi TC", undefined, "FTC"], ["Viktoria Plzen"], ["Midtjylland"], ["Malmö FF", undefined, "MFF"],
      ["Bodø/Glimt", undefined, "BG"], ["Maccabi Tel Aviv"], ["Ludogorets"], ["FCSB"], ["Sturm Graz"],
      ["Basel"], ["Celta Vigo"], ["SC Freiburg", undefined, "SCF"], ["Nottingham Forest"], ["Bologna"],
      ["Utrecht"],
    ],
  },
  {
    code: "UECL",
    kind: "cup",
    uefaRank: null,
    name: "Conference League",
    country: { el: "Ευρώπη", en: "Europe" },
    played: 6,
    api: { country: "World", id: 722432, names: ["UEFA Europa Conference League"], nameEl: GREEK_CLUBS },
    teams: [
      ["Fiorentina"], ["Crystal Palace"], ["Rayo Vallecano"], ["Mainz 05", undefined, "M05"], ["Strasbourg"],
      ["Vitória Guimarães", undefined, "VSC"], ["Heerenveen"], ["Göztepe"], ["Gent"], ["AEK Athens FC", "ΑΕΚ", "AEK"],
      ["Aris Thessaloniki", "Άρης", "ARI"], ["Legia Warszawa"], ["Lech Poznan"], ["Rapid Wien"], ["Shamrock Rovers"],
      ["Hearts"], ["Omonia Nicosia"], ["APOEL"], ["Slovan Bratislava"], ["Celje"], ["Hamrun Spartans"],
      ["Sparta Praha"], ["Djurgården"], ["Molde"], ["Brøndby"], ["Lugano"], ["Zrinjski Mostar"],
      ["Hajduk Split"], ["Rijeka"], ["Partizan"], ["Jagiellonia"], ["Shkëndija Tetovo", undefined, "SHK"],
      ["KuPS"], ["Drita"], ["Lincoln Red Imps"], ["Noah"],
    ],
  },
];

export const LEAGUE_CODES = LEAGUES.map((l) => l.code);

export function isLeagueCode(value: string): value is LeagueCode {
  return (LEAGUE_CODES as string[]).includes(value);
}

/** The table zone for a position: league rules from the config, fixed rules for UEFA competitions. */
export function zoneFor(config: LeagueConfig, position: number, total: number): Zone {
  if (config.kind === "cup") {
    // 2024+ league phase: 1–8 to the round of 16, 9–24 to the knockout play-offs.
    if (position <= 8) return "R16";
    if (position <= 24) return "PO";
    return "OUT";
  }
  const { cl, el, rel } = config.zones!;
  if (position <= cl) return "CL";
  if (position <= cl + el) return "EL";
  if (position > total - rel) return "REL";
  return null;
}
