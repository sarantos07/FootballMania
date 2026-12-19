/**
 * Pixel-art advertising boards beside the top goal, three on each side, in
 * Ballzy's style (black outline, flat colours, 3×5 pixel letters). Each one
 * links to the brand's own site. Pure SVG; shown only on screens ≥1024px.
 */
import type { ReactElement } from "react";

const W = 48; // units; one unit is one pixel (--px in CSS)
const H = 18;
const K = "#141414";
const WHITE = "#f6f2e6";

/** 3×5 letters (N is 4 wide), "#" = pixel. */
const FONT: Record<string, string[]> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  C: [".##", "#..", "#..", "#..", ".##"],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
  E: ["###", "#..", "##.", "#..", "###"],
  F: ["###", "#..", "##.", "#..", "#.."],
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"],
  L: ["#..", "#..", "#..", "#..", "###"],
  N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  P: ["##.", "#.#", "##.", "#..", "#.."],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  S: [".##", "#..", ".#.", "..#", "##."],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
  "-": ["..", "..", "##", "..", ".."],
  " ": [".", ".", ".", ".", "."],
};

type Px = [x: number, y: number, fill: string];

/** Pixels of a bitmap ("#" rows) placed at x, y. */
function bitmap(rows: string[], x: number, y: number, fill: string): Px[] {
  const out: Px[] = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => ch === "#" && out.push([x + c, y + r, fill])));
  return out;
}

/** A line of text, centred on the board, top at y. */
function text(s: string, y: number, fill: string): Px[] {
  const glyphs = [...s].map((ch) => FONT[ch]);
  const width = glyphs.reduce((w, g) => w + g[0].length + 1, -1);
  let x = Math.floor((W - width) / 2);
  const out: Px[] = [];
  for (const g of glyphs) {
    out.push(...bitmap(g, x, y, fill));
    x += g[0].length + 1;
  }
  return out;
}

function centred(rows: string[], y: number, fill: string): Px[] {
  return bitmap(rows, Math.floor((W - rows[0].length) / 2), y, fill);
}

type Board = { name: string; url: string; bg: string; art: () => Px[] };

const BOARDS: Board[] = [
  {
    name: "Coca-Cola",
    url: "https://www.coca-cola.com/",
    bg: "#e61a27",
    art: () => {
      const wave: Px[] = [];
      for (let x = 5; x < W - 5; x++) {
        const y = 11 + Math.round(Math.sin((x - 5) / 4.5) * 1.4);
        wave.push([x, y, WHITE], [x, y + 1, WHITE]);
      }
      return [...text("COCA-COLA", 3, WHITE), ...wave];
    },
  },
  {
    name: "PlayStation",
    url: "https://www.playstation.com/",
    bg: "#0b4fb3",
    art: () => {
      const shapes: [string[], string][] = [
        [["..#..", ".#.#.", ".#.#.", "#...#", "#####"], "#4fe0a8"],
        [[".###.", "#...#", "#...#", "#...#", ".###."], "#ff6b75"],
        [["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], "#a9cbff"],
        [["#####", "#...#", "#...#", "#...#", "#####"], "#ff9be2"],
      ];
      const x0 = Math.floor((W - (4 * 5 + 3 * 2)) / 2);
      return [...shapes.flatMap(([rows, fill], i) => bitmap(rows, x0 + i * 7, 3, fill)), ...text("PLAYSTATION", 10, WHITE)];
    },
  },
  {
    name: "adidas",
    url: "https://www.adidas.com/",
    bg: K,
    art: () => {
      // Three slanted bars of rising height.
      const bars: Px[] = [];
      for (let i = 0; i < 3; i++) {
        const h = 3 + 2 * i;
        for (let r = 0; r < h; r++) for (let w = 0; w < 3; w++) bars.push([17 + i * 5 + Math.floor(r / 2) + w, 8 - r, WHITE]);
      }
      return [...bars, ...text("ADIDAS", 11, WHITE)];
    },
  },
  {
    name: "Nike",
    url: "https://www.nike.com/",
    bg: WHITE,
    art: () => [
      ...centred(
        [
          "................##",
          "............####..",
          "#.......#####.....",
          "##...#####........",
          ".######...........",
          "..###.............",
        ],
        2,
        K,
      ),
      ...text("NIKE", 11, K),
    ],
  },
  {
    name: "EA SPORTS FC",
    url: "https://www.ea.com/games/ea-sports-fc",
    bg: K,
    art: () => [...text("EA SPORTS", 4, WHITE), ...text("FC", 11, "#00ff87")],
  },
  {
    name: "Heineken",
    url: "https://www.heineken.com/",
    bg: "#00843d",
    art: () => [
      ...centred(["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", "##...##"], 2, "#e3262f"),
      ...text("HEINEKEN", 11, WHITE),
    ],
  },
];

function BoardSvg({ board }: { board: Board }) {
  const px = board.art();
  const rects: ReactElement[] = px.map(([x, y, fill]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <rect width={W} height={H} fill={K} />
      <rect x={1} y={1} width={W - 2} height={H - 2} fill={board.bg} />
      <rect x={1} y={H - 2} width={W - 2} height={1} fill={K} opacity={0.25} />
      {rects}
    </svg>
  );
}

export function AdBoards() {
  const sides = [BOARDS.slice(0, 3), BOARDS.slice(3)];
  return (
    <>
      {sides.map((boards, i) => (
        <div key={i} className={`ad-boards ad-boards--${i ? "right" : "left"}`}>
          {boards.map((b) => (
            <a key={b.name} className="ad-board" href={b.url} target="_blank" rel="noopener noreferrer" aria-label={b.name} title={b.name}>
              <BoardSvg board={b} />
            </a>
          ))}
        </div>
      ))}
    </>
  );
}
