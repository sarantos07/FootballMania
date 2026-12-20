/**
 * Ballzy quiz: blank one number of a fun fact and offer four answers. Numbers the
 * fact itself gives away are never blanked (e.g. "two titles in a row, 2000 and ____").
 */

const THIS_YEAR = new Date().getFullYear();
// A whole number that is not part of a score (2-1), a decimal or a thousands group (100.000).
const NUMBER = /(?<![\d.,\-–:/])\d{1,4}(?![\d,\-–:/]|\.\d)/g;
// Words that tie two numbers together: one would give the other away.
const LINKED = /συνεχόμεν|στη σειρά|επόμεν|αργότερα|νωρίτερα|μετά από|πριν από|consecutive|back-to-back|in a row|following|later|earlier|after|before/i;
// Tournaments held every four years: when the year is one of their editions, the wrong answers are other editions.
const TOURNAMENTS = [
  { name: /Μουντιάλ|Παγκόσμιο Κύπελλο|World Cup/i, mod: 2, from: 1930, skip: [1942, 1946] },
  { name: /\bEuro\b/, mod: 0, from: 1960, skip: [] },
  { name: /Ολυμπιακ|Olympic/i, mod: 0, from: 1900, skip: [1916, 1940, 1944] },
];

// Stage names ("round of 16", "φάση των 16"): not a number worth asking about.
const STAGE = /(των|of|last|τελευταίων|τελευταίους)\s*$/i;

const isYear = (token: string) => token.length === 4 && Number(token) >= 1850 && Number(token) <= THIS_YEAR;

export interface Blanked {
  /** The fact split around the blanked number (every occurrence of it). */
  parts: string[];
  options: number[];
  answer: number;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function spreadOf(n: number, year: boolean): number {
  return year ? 10 : n <= 10 ? 4 : Math.max(3, Math.round(n * 0.3));
}

function distractors(n: number, year: boolean, fact: string, shown: number[]): number[] {
  const edition = year ? TOURNAMENTS.find((t) => t.name.test(fact) && n % 4 === t.mod && n >= t.from) : undefined;
  const near: number[] = [];
  if (edition) for (let k = 1; k <= 4; k++) near.push(n - 4 * k, n + 4 * k);
  else for (let d = 1; d <= spreadOf(n, year); d++) near.push(n - d, n + d);
  const ok = near.filter(
    // A number already in the fact ("1978, ____ and 2022") is never a wrong answer: it would be too easy.
    (x) => x > 0 && !shown.includes(x) && (!year || x <= THIS_YEAR) && (!edition || (x >= edition.from && !edition.skip.includes(x))),
  );
  return shuffle(ok).slice(0, 3);
}

/** A question from a fact, or null when no number in it makes a fair one. */
export function blankFact(fact: string): Blanked | null {
  const found = [...fact.matchAll(NUMBER)];
  const values = [...new Set(found.map((m) => m[0]))];
  if (values.length > 1 && LINKED.test(fact)) return null;
  const fair = values.filter((token) => {
    const n = Number(token);
    const year = isYear(token);
    if (!year && n < 2) return false;
    if (!year && found.some((m) => m[0] === token && STAGE.test(fact.slice(0, m.index)))) return false;
    // Another number close by would hint at this one (2000 → 2001, 9 goals in 7 games).
    return !values.some((other) => other !== token && isYear(other) === year && Math.abs(Number(other) - n) <= spreadOf(n, year));
  });
  if (!fair.length) return null;
  const years = fair.filter(isYear);
  const token = shuffle(years.length ? years : fair)[0];
  const n = Number(token);
  const wrong = distractors(n, isYear(token), fact, values.map(Number));
  if (wrong.length < 3) return null;
  const options = [n, ...wrong].sort((a, b) => a - b);
  const parts = fact.split(new RegExp(`(?<![\\d.,\\-–:/])${token}(?![\\d,\\-–:/]|\\.\\d)`));
  return { parts, options, answer: options.indexOf(n) };
}
