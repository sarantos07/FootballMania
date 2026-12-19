/**
 * Ballzy's pixel art: a 24×24 sprite built from a head (12×11, drawn at column 6)
 * and a body (13 rows, from row 11). Each frame is a pair of variants, so the
 * head can blink or talk while the body runs, waves or sits.
 *
 * K outline · W ball white · S ball shade · O shirt orange · L skin · G boots (lime) · . empty
 */
export const PALETTE: Record<string, string> = {
  K: "#141414",
  W: "#f6f2e6",
  S: "#cbc3ae",
  O: "#ff8a1f",
  L: "#f2c393",
  G: "#c6f36b",
};

const HEAD_BASE = [
  "...KKKKKK...",
  ".KKWWKKWWKK.",
  ".KWWKKKKWWK.",
  "KKWWWKKWWWKK",
  "KWWWWWWWWWWK",
  "KWWKWWWWKWWK",
  "KWWKWWWWKWWK",
  "KKWWWWWWWWKK",
  ".KWWKWWKWWK.",
  ".KKWWKKWWKK.",
  "...KKKKKK...",
];

const withRows = (rows: Record<number, string>) => HEAD_BASE.map((r, i) => rows[i] ?? r);

export const HEADS = {
  normal: HEAD_BASE,
  blink: withRows({ 5: "KWWWWWWWWWWK", 6: "KWKKWWWWKKWK" }),
  lookL: withRows({ 5: "KWKWWWWKWWWK", 6: "KWKWWWWKWWWK" }),
  lookR: withRows({ 5: "KWWWKWWWWKWK", 6: "KWWWKWWWWKWK" }),
  talk: withRows({ 8: ".KWWKKKKWWK." }),
  sleep: withRows({ 5: "KWWWWWWWWWWK", 6: "KWKKWWWWKKWK", 8: ".KWWWWWWWWK." }),
} satisfies Record<string, string[]>;

// Lower-right shading on the ball (head coordinates), applied to every head.
const SHADE: Array<[number, number]> = [
  [5, 10],
  [6, 10],
  [7, 9],
  [8, 8],
  [8, 9],
];

const BLANK = "........................";
const STAND = [
  ".....KKKKKKKKKKKKKK.....",
  ".....KOOOKKOOKKOOOK.....",
  ".....KOOOKKOOKKOOOK.....",
  ".....KLKOKKOOKKOKLK.....",
  ".....KLKOKKOOKKOKLK.....",
  ".....KLKOKKOOKKOKLK.....",
  ".....KLKWWWWWWWWKLK.....",
  "......KKWWWWWWWWKK......",
  ".......KWWWKKWWWK.......",
  ".......KLLK..KLLK.......",
  ".......KOOK..KOOK.......",
  "......KGGGK..KGGGK......",
  "......KKKKK..KKKKK......",
];
const ARMS_UP_TOP = [
  "...KLKKKKKKKKKKKKKKKLK..",
  "....KOOOOKKOOKKOOOOK....",
  ".....KOOOKKOOKKOOOK.....",
  ".......KOKKOOKKOK.......",
  ".......KOKKOOKKOK.......",
  ".......KOKKOOKKOK.......",
];
const RUN1_LEGS = [
  ".......KWWWKKWWWK.......",
  "......KLLK....KLLK......",
  ".....KOOK......KOOK.....",
  "....KGGGK......KGGK.....",
  "....KKKKK......KKKK.....",
];
const mirror = (rows: string[]) => rows.map((r) => [...r].reverse().join(""));
const run1 = [...STAND.slice(0, 8), ...RUN1_LEGS];

export const BODIES = {
  stand: STAND,
  run1,
  run2: [
    ...STAND.slice(0, 8),
    ".......KWWWKKWWWK.......",
    "........KLLLLK..........",
    "........KOOOOK..........",
    ".......KGGGGGGK.........",
    ".......KKKKKKKK.........",
  ],
  run3: mirror(run1),
  air: [
    ...ARMS_UP_TOP,
    ".......KWWWWWWWWK.......",
    ".......KWWWKKWWWK.......",
    ".......KLLK..KLLK.......",
    "......KGGGK..KGGGK......",
    "......KKKKK..KKKKK......",
    BLANK,
    BLANK,
  ],
  fall: [
    ...ARMS_UP_TOP,
    ".......KWWWWWWWWK.......",
    ".......KWWWKKWWWK.......",
    ".......KLLK..KLLK.......",
    ".......KOOK..KOOK.......",
    "......KGGGK..KGGGK......",
    "......KKKKK..KKKKK......",
    BLANK,
  ],
  wave: [
    ".....KKKKKKKKKKKKKKKLK..",
    ".....KOOOKKOOKKOOOOK....",
    ".....KOOOKKOOKKOOOK.....",
    ".....KLKOKKOOKKOK.......",
    ".....KLKOKKOOKKOK.......",
    ".....KLKOKKOOKKOK.......",
    ".....KLKWWWWWWWWK.......",
    "......KKWWWWWWWWK.......",
    ...STAND.slice(8),
  ],
  // Celebration: on his knees, arms up, two rows lower (the head moves down with it).
  cheer: [
    BLANK,
    BLANK,
    ...ARMS_UP_TOP,
    ".......KWWWWWWWWK.......",
    ".......KWWWKKWWWK.......",
    ".......KLLK..KLLK.......",
    "......KLLLKKKLLLOOOGGK..",
    "......KKKKKKKKKKKKKKKK..",
  ],
  // Sitting: three rows lower (the head moves down with it), legs out in front.
  sit: [
    BLANK,
    BLANK,
    BLANK,
    ...STAND.slice(0, 8),
    "....KGGKLLLLLLLLKGGK....",
    "....KKKKKKKKKKKKKKKK....",
  ],
} satisfies Record<string, string[]>;

export type HeadName = keyof typeof HEADS;
export type BodyName = keyof typeof BODIES;

export type Run = { x: number; y: number; w: number; c: string };

/** Rows → horizontal runs of one colour, so a frame is a handful of <rect>s. */
export function toRuns(rows: string[], dx = 0, dy = 0, shade = false): Run[] {
  const runs: Run[] = [];
  rows.forEach((row, y) => {
    const chars = [...row].map((c, x) => (shade && c === "W" && SHADE.some(([sy, sx]) => sy === y && sx === x) ? "S" : c));
    for (let x = 0; x < chars.length; ) {
      const c = chars[x];
      let w = 1;
      while (chars[x + w] === c) w++;
      if (c !== ".") runs.push({ x: x + dx, y: y + dy, w, c: PALETTE[c] });
      x += w;
    }
  });
  return runs;
}
