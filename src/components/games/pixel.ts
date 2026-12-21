/**
 * Shared pixel-art helpers for the canvas games: a small logical canvas scaled up
 * with crisp pixels, Ballzy's head as the ball, the pitch, a goal and players.
 */
import { HEADS, PALETTE } from "@/components/ballzy/sprite";

export const COLORS = {
  pitch: "#1f2a1c",
  stripe: "#233020",
  line: "#e8e2cf",
  net: "#b9b3a2",
  lime: "#c6f36b",
  orange: "#ff8a1f",
  red: "#c4462f",
  navy: "#2b3a67",
  skin: "#f2c393",
  dark: "#141414",
};

/** Decorative motion (confetti, shake) only when the site's motion class is on. */
export const motionOn = () => typeof document !== "undefined" && document.documentElement.classList.contains("motion");

/** Pointer position in the canvas's own (logical) pixels. */
export function toLogical(canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
}

let ballImage: HTMLCanvasElement | null = null;
/** Ballzy's head (12×11), pre-drawn once. */
function ball(): HTMLCanvasElement {
  if (ballImage) return ballImage;
  const c = document.createElement("canvas");
  c.width = 12;
  c.height = 11;
  const ctx = c.getContext("2d")!;
  HEADS.normal.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      ctx.fillStyle = PALETTE[ch];
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  ballImage = c;
  return c;
}

/** The ball centred at (x, y), `size` logical pixels wide, optionally spun. */
export function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, size = 12, angle = 0) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.drawImage(ball(), -size / 2, (-size * 11) / 24, size, (size * 11) / 12);
  ctx.restore();
}

export function drawPitch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = (y / 16) % 2 ? COLORS.stripe : COLORS.pitch;
    ctx.fillRect(0, y, w, 16);
  }
}

/** A goal seen from behind the penalty spot: posts, bar and net. */
export function drawGoal(ctx: CanvasRenderingContext2D, g: { x: number; y: number; w: number; h: number }) {
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.fillStyle = COLORS.net;
  for (let x = g.x + 4; x < g.x + g.w; x += 5) ctx.fillRect(x, g.y, 1, g.h);
  for (let y = g.y + 4; y < g.y + g.h; y += 5) ctx.fillRect(g.x, y, g.w, 1);
  ctx.fillStyle = COLORS.line;
  ctx.fillRect(g.x - 2, g.y - 2, g.w + 4, 2); // bar
  ctx.fillRect(g.x - 2, g.y - 2, 2, g.h + 2); // posts
  ctx.fillRect(g.x + g.w, g.y - 2, 2, g.h + 2);
  ctx.fillRect(0, g.y + g.h, ctx.canvas.width, 1); // goal line
}

/**
 * A little player, feet at (x, y), 8 wide and 16 tall. `dive` (-1..1) tilts a
 * goalkeeper sideways; `arms` raises the arms (keeper or wall).
 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shirt: string,
  opts: { dive?: number; arms?: boolean; gloves?: boolean } = {},
) {
  const { dive = 0, arms = false, gloves = false } = opts;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (dive) ctx.rotate((dive * Math.PI) / 2.4);
  const px = (cx: number, cy: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx, cy, w, h);
  };
  px(-2, -16, 4, 4, COLORS.skin); // head
  px(-3, -12, 6, 6, shirt); // body
  px(-3, -6, 6, 2, COLORS.dark); // shorts
  px(-3, -4, 2, 4, COLORS.skin); // legs
  px(1, -4, 2, 4, COLORS.skin);
  if (arms) {
    px(-5, -17, 2, 6, shirt);
    px(3, -17, 2, 6, shirt);
    if (gloves) {
      px(-5, -19, 2, 2, COLORS.lime);
      px(3, -19, 2, 2, COLORS.lime);
    }
  } else {
    px(-5, -12, 2, 5, shirt);
    px(3, -12, 2, 5, shirt);
  }
  ctx.restore();
}

/** A goalkeeper on the goal line `lineY`, bigger than the other players, with outlined kit and big gloves. */
export function drawKeeper(ctx: CanvasRenderingContext2D, k: { x: number; lift: number; lean: number; gloveX: number; gloveH: number }, lineY: number, spread: number) {
  const parts: Array<[number, number, number, number, string]> = [
    [-4, -8, 3, 8, COLORS.skin], // legs
    [1, -8, 3, 8, COLORS.skin],
    [-4, -2, 3, 2, COLORS.orange], // boots
    [1, -2, 3, 2, COLORS.orange],
    [-4, -12, 8, 4, COLORS.navy], // shorts
    [-4, -21, 8, 9, COLORS.lime], // shirt
    [-3, -27, 6, 6, COLORS.skin], // head
  ];
  ctx.save();
  ctx.translate(k.x, lineY - k.lift);
  ctx.rotate(k.lean);
  for (const [x, y, w, h] of parts) {
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  }
  for (const [x, y, w, h, c] of parts) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = COLORS.dark;
  ctx.fillRect(-3, -27, 6, 2); // hair
  ctx.restore();
  // Arms: pixel steps from the shoulders to the gloves (apart when ready, together on the ball).
  const cos = Math.cos(k.lean);
  const sin = Math.sin(k.lean);
  const square = (x: number, y: number, size: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  };
  for (const side of [-1, 1]) {
    const from = { x: k.x + sin * 19 + cos * side * 4, y: lineY - k.lift - cos * 19 + sin * side * 4 };
    const gap = side * (2.5 + spread * 7);
    const to = { x: k.gloveX + cos * gap, y: lineY - k.gloveH + sin * gap };
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2));
    for (const [size, c] of [[5, COLORS.dark], [3, COLORS.lime]] as const)
      for (let i = 0; i <= steps; i++) square(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps, size, c);
    square(to.x, to.y, 7, COLORS.dark);
    square(to.x, to.y, 5, COLORS.line);
  }
}

/** A few puffs of dust going out from (x, y); a stepper like confetti. */
export function dust(x: number, y: number) {
  let age = 0;
  return (ctx: CanvasRenderingContext2D) => {
    age++;
    ctx.fillStyle = COLORS.line;
    const size = age < 8 ? 3 : 2;
    for (const [dx, dy] of [[-1, -0.3], [-0.6, -0.7], [0.6, -0.7], [1, -0.3]]) ctx.fillRect(Math.round(x + dx * (8 + age)), Math.round(y + dy * age), size, size);
    return age < 16;
  };
}

/** Small confetti burst; returns a stepper that draws it and says if it is still alive. */
export function confetti(x: number, y: number) {
  const bits = Array.from({ length: 24 }, () => ({
    x,
    y,
    vx: (Math.random() - 0.5) * 3,
    vy: -Math.random() * 3 - 1,
    c: [COLORS.lime, COLORS.orange, COLORS.line][Math.floor(Math.random() * 3)],
  }));
  let life = 50;
  return (ctx: CanvasRenderingContext2D) => {
    life--;
    for (const b of bits) {
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.12;
      ctx.fillStyle = b.c;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), 2, 2);
    }
    return life > 0;
  };
}
