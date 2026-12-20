export const LANGS = ["el", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "el";

export function isLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

const el = {
  meta: {
    title: "footballmania — European Leagues",
    description: "Βαθμολογίες των κορυφαίων ευρωπαϊκών πρωταθλημάτων και του Champions, Europa και Conference League σε μια ματιά.",
  },
  nav: { overview: "Επισκόπηση", leagues: "Πρωταθλήματα", language: "Γλώσσα" },
  search: { open: "Αναζήτηση", placeholder: "Ομάδα, πρωτάθλημα ή χώρα…", empty: "Δεν βρέθηκε τίποτα", leagues: "Διοργανώσεις", teams: "Ομάδες" },
  overview: {
    title: "European Leagues",
    subtitle: "Βαθμολογίες σε μια ματιά · Πρωταθλήματα και Champions, Europa, Conference League · Σεζόν",
    leaders: "Πρωτοπόροι",
    fullTable: "Πλήρης βαθμολογία",
  },
  updated: "Ενημέρωση",
  matchday: "Αγωνιστική",
  season: "Σεζόν",
  table: {
    pos: "#", team: "Ομάδα", p: "Α", w: "Ν", d: "Ι", l: "Η", goals: "Γκολ", gd: "ΔΤ", pts: "Β", form: "Φόρμα",
    legend: "Α: Αγώνες · Ν: Νίκες · Ι: Ισοπαλίες · Η: Ήττες · ΔΤ: Διαφορά τερμάτων · Β: Βαθμοί",
    caption: "Βαθμολογία",
    empty: "Δεν υπάρχει βαθμολογία για αυτή τη λίγκα αυτή τη στιγμή. Θα εμφανιστεί μόλις είναι διαθέσιμα τα δεδομένα.",
  },
  more: {
    title: "Όλα τα πρωταθλήματα της Ευρώπης",
    note: "Οι πρώτες κατηγορίες των υπόλοιπων χωρών της UEFA. Η βαθμολογία ανανεώνεται κάθε 12 ώρες.",
  },
  zones: {
    CL: "Champions League",
    EL: "Europa League",
    REL: "Υποβιβασμός",
    R16: "Φάση των 16",
    PO: "Play-off νοκ άουτ",
    OUT: "Αποκλεισμός",
  },
  knockout: {
    title: "Νοκ άουτ",
    rounds: { R32: "Play-off", R16: "Φάση των 16", QF: "Προημιτελικοί", SF: "Ημιτελικοί", F: "Τελικός" },
    empty:
      "Η φάση των νοκ άουτ ξεκινά τον Φεβρουάριο. Τα ζευγάρια θα εμφανιστούν εδώ μετά την κλήρωση και τη λήξη της φάσης πρωταθλήματος.",
    pens: "πέν.",
    unavailable: "Το ταμπλό των νοκ άουτ δεν είναι διαθέσιμο αυτή τη στιγμή.",
  },
  europe: "Ευρωπαϊκή διοργάνωση",
  result: { W: "Ν", D: "Ι", L: "Η" },
  resultLong: { W: "Νίκη", D: "Ισοπαλία", L: "Ήττα" },
  team: {
    position: (n: number) => `${n}η θέση`,
    points: "Βαθμοί",
    goalsFor: "Γκολ υπέρ",
    goalsAgainst: "Γκολ κατά",
    goalDiff: "Διαφορά",
    form: "Φόρμα · 5 τελευταίοι αγώνες",
    recent: "Τελευταία αποτελέσματα",
    upcoming: "Επόμενοι αγώνες",
    homeAway: "Εντός / Εκτός έδρας",
    home: "Εντός",
    away: "Εκτός",
    homeShort: "Ε",
    awayShort: "Χ",
    played: "Αγώνες",
    wdl: "Ν – Ι – Η",
    goals: "Γκολ",
    noUpcoming: "Δεν υπάρχουν προγραμματισμένοι αγώνες.",
    places: "Θέσεις",
    domestic: "Πρωτάθλημα",
    european: "Ευρώπη",
    notInEurope: "Δεν συμμετέχει σε ευρωπαϊκή διοργάνωση",
    noDomestic: "Το πρωτάθλημα δεν βρέθηκε",
    stats: "Στατιστικά ανά διοργάνωση",
    venue: "Γήπεδο",
    founded: "Ίδρυση",
    coach: "Προπονητής",
    leagueShort: "Πρωτ.",
  },
  footer: "Ενδεικτικά δεδομένα · footballmania © 2026",
  footerLive: "Δεδομένα: {sources} · footballmania © 2026",
  sampleNotice: "Τα ζωντανά δεδομένα δεν είναι διαθέσιμα αυτή τη στιγμή · εμφανίζονται ενδεικτικά δεδομένα.",
  notFound: { title: "Η σελίδα δεν βρέθηκε", back: "Πίσω στην επισκόπηση" },
  ballzy: { label: "Ballzy: πάτα για ένα fun fact", more: "Κι άλλο ▸", close: "Κλείσιμο" },
  ai: {
    ask: "Ρώτα με κάτι 💬",
    hello: "Γεια! Ρώτα με ό,τι θες για βαθμολογίες, ομάδες και αγώνες ⚽",
    placeholder: "π.χ. Πόσο απέχει ο ΠΑΟΚ από την κορυφή;",
    send: "Στείλε",
    thinking: "Ο Ballzy γράφει",
    you: "Εσύ",
    limit: "Κουράστηκα για σήμερα, ξαναρώτα αύριο! 😴",
    unavailable: "Κάτι πήγε στραβά, ξαναδοκίμασε σε λίγο.",
    general: "από γενική γνώση, όχι από τα δεδομένα του site",
    analysisTitle: "Ανάλυση από τον Ballzy",
    analysisButton: "Γράψε ανάλυση",
    analysisWriting: "Ο Ballzy γράφει την ανάλυση…",
  },
  matchesUnavailable: "Οι αγώνες της ομάδας δεν είναι διαθέσιμοι αυτή τη στιγμή. Η βαθμολογία είναι κανονικά ενημερωμένη.",
};

export type Dictionary = typeof el;

const en: Dictionary = {
  meta: {
    title: "footballmania — European Leagues",
    description: "Standings for Europe's top leagues and the Champions, Europa and Conference League at a glance.",
  },
  nav: { overview: "Overview", leagues: "Leagues", language: "Language" },
  search: { open: "Search", placeholder: "Team, league or country…", empty: "Nothing found", leagues: "Competitions", teams: "Teams" },
  overview: {
    title: "European Leagues",
    subtitle: "Standings at a glance · Top leagues plus the Champions, Europa and Conference League · Season",
    leaders: "Leaders",
    fullTable: "Full table",
  },
  updated: "Updated",
  matchday: "Matchday",
  season: "Season",
  table: {
    pos: "#", team: "Team", p: "P", w: "W", d: "D", l: "L", goals: "Goals", gd: "GD", pts: "Pts", form: "Form",
    legend: "P: Played · W: Won · D: Drawn · L: Lost · GD: Goal difference · Pts: Points",
    caption: "Standings",
    empty: "There is no table for this league right now. It will appear as soon as the data is available.",
  },
  more: {
    title: "All European leagues",
    note: "The top flights of the other UEFA countries. Tables refresh every 12 hours.",
  },
  zones: {
    CL: "Champions League",
    EL: "Europa League",
    REL: "Relegation",
    R16: "Round of 16",
    PO: "Knockout play-offs",
    OUT: "Eliminated",
  },
  knockout: {
    title: "Knockout stage",
    rounds: { R32: "Play-offs", R16: "Round of 16", QF: "Quarter-finals", SF: "Semi-finals", F: "Final" },
    empty: "The knockout stage starts in February. The ties will appear here after the league phase and the draw.",
    pens: "pens",
    unavailable: "The knockout bracket is unavailable right now.",
  },
  europe: "UEFA competition",
  result: { W: "W", D: "D", L: "L" },
  resultLong: { W: "Win", D: "Draw", L: "Loss" },
  team: {
    position: (n: number) => {
      const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
      return `${n}${s} place`;
    },
    points: "Points",
    goalsFor: "Goals for",
    goalsAgainst: "Goals against",
    goalDiff: "Difference",
    form: "Form · last 5 matches",
    recent: "Recent results",
    upcoming: "Upcoming matches",
    homeAway: "Home / Away",
    home: "Home",
    away: "Away",
    homeShort: "H",
    awayShort: "A",
    played: "Played",
    wdl: "W – D – L",
    goals: "Goals",
    noUpcoming: "No scheduled matches.",
    places: "Positions",
    domestic: "League",
    european: "Europe",
    notInEurope: "Not in a UEFA competition",
    noDomestic: "League not found",
    stats: "Stats by competition",
    venue: "Stadium",
    founded: "Founded",
    coach: "Coach",
    leagueShort: "League",
  },
  footer: "Sample data · footballmania © 2026",
  footerLive: "Data: {sources} · footballmania © 2026",
  sampleNotice: "Live data is unavailable right now · showing sample data.",
  notFound: { title: "Page not found", back: "Back to overview" },
  ballzy: { label: "Ballzy: tap for a fun fact", more: "Another ▸", close: "Close" },
  ai: {
    ask: "Ask me something 💬",
    hello: "Hi! Ask me anything about tables, teams and matches ⚽",
    placeholder: "e.g. How far is Arsenal from the top?",
    send: "Send",
    thinking: "Ballzy is typing",
    you: "You",
    limit: "I'm tired for today, ask me again tomorrow! 😴",
    unavailable: "Something went wrong, try again shortly.",
    general: "from general knowledge, not from the site's data",
    analysisTitle: "Ballzy's analysis",
    analysisButton: "Write an analysis",
    analysisWriting: "Ballzy is writing the analysis…",
  },
  matchesUnavailable: "The team's matches are unavailable right now. The standings are up to date.",
};

const dictionaries: Record<Lang, Dictionary> = { el, en };

export function t(lang: Lang): Dictionary {
  return dictionaries[lang];
}

const locales: Record<Lang, string> = { el: "el-GR", en: "en-GB" };

export function formatDate(iso: string, lang: Lang, withYear = false): string {
  return new Intl.DateTimeFormat(locales[lang], {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function teamName(team: { name: string; nameEl?: string }, lang: Lang): string {
  return lang === "el" && team.nameEl ? team.nameEl : team.name;
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}
