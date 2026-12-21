/** Keepy-uppy physics, without canvas or React. Units: logical pixels and 60 fps frames; y grows downwards. */
export const W = 180;
export const H = 240;
export const GROUND = H - 22; // top of the grass strip
export const SIZE = 32; // the ball
const R = SIZE / 2;
const GRACE = 10; // frames: a tap just after the ball lands still saves it
const APEX = 40; // every kick sends the ball about this high
const REACHABLE = H * 0.3; // the foot can't get to a ball above this line
export const BOOT_TOP = GROUND - 14; // where the ball rests before the first tap

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  kicks: number;
  grounded: number; // frames spent on the floor
}

export const newBall = (): Ball => ({ x: W / 2, y: BOOT_TOP - R, vx: 0, vy: 0, angle: 0, kicks: 0, grounded: 0 });

/** Floaty at first (about 2 s per bounce), a bit quicker with every kick, at its hardest after 120. */
const gravity = (kicks: number) => 0.07 + Math.min(kicks, 120) * 0.0005;

/** Moves the ball by `dt` frames; true when it is lost on the floor. */
export function step(b: Ball, dt: number): boolean {
  b.vy += gravity(b.kicks) * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.angle += b.vx * 0.05 * dt;
  if (b.x < R || b.x > W - R) {
    b.x = Math.max(R, Math.min(W - R, b.x));
    b.vx *= -0.8;
  }
  if (b.y < R) {
    b.y = R;
    b.vy = 0;
  }
  if (b.y + R < GROUND) return false;
  b.y = GROUND - R;
  b.vy = 0;
  b.grounded += dt;
  return b.grounded > GRACE;
}

/** Whether a tap at (x, y) gets the ball: anywhere around it or below it, wider for a finger. */
export function hits(b: Ball, x: number, y: number, touch: boolean): boolean {
  const reach = R + (touch ? 34 : 26);
  return b.vy >= 0 && b.y > REACHABLE && Math.abs(x - b.x) < reach && y > b.y - reach;
}

/** Kicks the ball up; hit it on its left side and it flies right, and the other way round. */
export function kick(b: Ball, x: number, random: () => number) {
  const drift = 0.8 + Math.min(b.kicks, 120) * 0.006; // sideways speed limit
  b.vx = Math.max(-drift, Math.min(drift, (b.x - x) * 0.025 + (random() - 0.5) * 0.6));
  b.kicks++;
  b.grounded = 0;
  b.vy = -Math.sqrt(2 * gravity(b.kicks) * (b.y - APEX));
}
