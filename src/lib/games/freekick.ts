/**
 * Free-kick geometry, without canvas or React. The keeper's pose when the ball
 * arrives is both what is drawn and what decides save or goal.
 */
export const W = 240;
export const H = 160;
export const GOAL = { x: 60, y: 26, w: 120, h: 40 };
export const LINE_Y = GOAL.y + GOAL.h; // goal line on screen
export const BALL_Y = 142;
export const WALL_DEPTH = 0.35; // how far along the way to goal the wall stands
export const WALL_GAP = 12; // from one player of the wall to the next
export const FLIGHT_MS = 750;
const WALL_HEIGHT = 22;
const LIFT = 19; // how much the ball rises mid-flight, on top of the aimed height

export type Outcome = "goal" | "wall" | "saved" | "miss" | "post";

export interface Setup {
  ballX: number;
  wallX: number;
  wallCount: number;
  keeperX: number;
  leap: number; // how far the keeper's push-off carries him
  delay: number; // ms before he reacts
}

/** Each kick: a new spot, a wall covering the ball's side of the goal, a sharper keeper on the other side. */
export function setupFor(attempt: number, random: () => number): Setup {
  const ballX = 60 + random() * 120;
  const centre = GOAL.x + GOAL.w / 2;
  const side = Math.sign(ballX - centre) || 1;
  return {
    ballX,
    wallX: ballX + (centre - ballX) * WALL_DEPTH + side * 8,
    wallCount: attempt < 5 ? 3 : 4,
    keeperX: centre - side * 10,
    leap: attempt * 1.5,
    delay: 280 - attempt * 12,
  };
}

export interface Shot {
  tx: number; // target on the goal plane (screen x)
  th: number; // target height above the goal line
  curve: number; // sideways bend at mid-flight
}

/** The ball `d` of the way to goal (0 = the spot, 1 = the goal line): screen x and height above the grass. */
export function ballAt(s: Setup, k: Shot, d: number) {
  const bow = 4 * d * (1 - d);
  return { x: s.ballX + (k.tx - s.ballX) * d + k.curve * bow, h: k.th * d + LIFT * bow };
}

const ARMS = 30; // feet to gloves, fully stretched
const TOUCH = 5; // gloves this close to the ball's centre touch it

export interface Pose {
  x: number; // feet
  lift: number; // feet above the goal line
  lean: number; // radians from upright, towards the ball
  gloveX: number;
  gloveH: number;
}

const ease = (p: number) => 1 - (1 - p) ** 2;
const clamp01 = (p: number) => Math.max(0, Math.min(1, p));

/**
 * The keeper `ms` after the kick: he waits, pushes off and stretches at the
 * ball, is at full stretch when it gets there, then lands on the grass.
 */
export function keeperPose(s: Setup, k: Shot, outcome: Outcome | null, ms: number): Pose {
  const dx = k.tx - s.keeperX;
  const far = Math.hypot(dx, k.th);
  // He pulls out of shots that hit the wall, and never gets a hand to the frame or to a ball going wide.
  const leap = outcome === "wall" ? 0 : outcome === "miss" || outcome === "post" ? Math.min(s.leap, far - ARMS - 10) : s.leap;
  const push = Math.max(0, Math.min(leap, far - ARMS));
  const aim = Math.atan2(dx, k.th);
  const dives = Math.abs(dx) > 12;
  const p = outcome === "wall" ? 0 : ease(clamp01((ms - s.delay) / (FLIGHT_MS - s.delay)));
  const landed = ease(clamp01((ms - FLIGHT_MS) / 260));
  const reach = Math.min(far - push, ARMS);
  const flat = dives ? Math.sign(dx) * 1.45 : 0;
  const line = aim + (dives ? (flat - aim) * landed : 0); // feet to gloves
  const x = s.keeperX + Math.sin(aim) * push * p;
  const lift = Math.cos(aim) * push * p * (1 - landed);
  return {
    x,
    lift,
    lean: (dives ? line : Math.sin(aim) * 0.15) * p,
    gloveX: x + Math.sin(line) * reach * p,
    gloveH: lift + 14 * (1 - p) + Math.cos(line) * reach * p,
  };
}

export function judge(s: Setup, k: Shot): Outcome {
  const wall = ballAt(s, k, WALL_DEPTH);
  if (Math.abs(wall.x - s.wallX) < (s.wallCount * WALL_GAP) / 2 + 2 && wall.h < WALL_HEIGHT) return "wall";
  const right = GOAL.x + GOAL.w;
  const onFrame = Math.abs(k.tx - GOAL.x) < 2 || Math.abs(k.tx - right) < 2 || Math.abs(k.th - GOAL.h) < 2;
  if (onFrame && k.th < GOAL.h + 2 && k.tx > GOAL.x - 2 && k.tx < right + 2) return "post";
  if (k.tx < GOAL.x || k.tx > right || k.th > GOAL.h) return "miss";
  const pose = keeperPose(s, k, null, FLIGHT_MS);
  return Math.hypot(pose.gloveX - k.tx, pose.gloveH - k.th) <= TOUCH ? "saved" : "goal";
}
