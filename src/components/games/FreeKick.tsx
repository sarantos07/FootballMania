"use client";

import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/games/catalog";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";
import { COLORS, confetti, drawBall, drawGoal, drawPitch, drawPlayer, motionOn, toLogical } from "./pixel";

const W = 240;
const H = 160;
const ATTEMPTS = 10;
const GOAL = { x: 76, y: 30, w: 88, h: 30 };
const LINE_Y = GOAL.y + GOAL.h; // goal line on screen
const BALL_Y = 142;
const WALL_DEPTH = 0.35; // how far along the way to goal the wall stands
const WALL_HEIGHT = 16;
const LIFT = 14; // how much the ball rises mid-flight, on top of the aimed height
const FLIGHT_MS = 750;

type Outcome = "goal" | "wall" | "saved" | "miss" | "post";

// Randomness and the clock live outside render (handlers and the frame loop only).
const clock = () => performance.now();
const random = () => Math.random();

/** Perspective: 0 at the ball, 1 at the goal line. */
const groundY = (d: number) => BALL_Y + (LINE_Y - BALL_Y) * d;
const scaleAt = (d: number) => 1 - 0.45 * d;

interface Setup {
  ballX: number;
  wallX: number;
  wallCount: number;
  keeperX: number;
  reach: number;
}

/** Each kick: a new spot, a wall between the ball and the near post, a sharper keeper. */
function setupFor(attempt: number): Setup {
  const ballX = 60 + random() * 120;
  const centre = GOAL.x + GOAL.w / 2;
  const side = Math.sign(ballX - centre) || 1;
  const wallCount = attempt < 4 ? 3 : 4;
  const wallX = ballX + (centre - ballX) * WALL_DEPTH + side * 6;
  return { ballX, wallX, wallCount, keeperX: centre - side * 10, reach: 7 + attempt * 0.5 };
}

interface Kick {
  tx: number; // target on the goal plane (screen x)
  th: number; // target height above the goal line
  curve: number; // sideways bend at mid-flight
  start: number;
  outcome: Outcome;
  stopAt: number; // depth where the ball stops (wall) or 1
}

function judge(s: Setup, tx: number, th: number, curve: number): { outcome: Outcome; stopAt: number } {
  const wallSpan = (s.wallCount * 9 * scaleAt(WALL_DEPTH)) / 2;
  const xAt = (d: number) => s.ballX + (tx - s.ballX) * d + curve * 4 * d * (1 - d);
  const hAt = (d: number) => th * d + LIFT * 4 * d * (1 - d);
  if (Math.abs(xAt(WALL_DEPTH) - s.wallX) < wallSpan + 2 && hAt(WALL_DEPTH) < WALL_HEIGHT) return { outcome: "wall", stopAt: WALL_DEPTH };
  const nearPost = Math.abs(tx - GOAL.x) < 2 || Math.abs(tx - GOAL.x - GOAL.w) < 2 || Math.abs(th - GOAL.h) < 2;
  if (nearPost && th <= GOAL.h + 1 && tx >= GOAL.x - 2 && tx <= GOAL.x + GOAL.w + 2) return { outcome: "post", stopAt: 1 };
  if (tx < GOAL.x || tx > GOAL.x + GOAL.w || th > GOAL.h) return { outcome: "miss", stopAt: 1 };
  // The keeper gets across in time unless it is out of reach or right in the top corner.
  const topCorner = th > GOAL.h * 0.7 && (tx < GOAL.x + 14 || tx > GOAL.x + GOAL.w - 14);
  return { outcome: Math.abs(tx - s.keeperX) < s.reach + 18 * (1 - th / GOAL.h) * 0.5 && !topCorner ? "saved" : "goal", stopAt: 1 };
}

function Round({ lang, onFinish }: { lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [goals, setGoals] = useState(0);
  const [quip, setQuip] = useState<string | null>(dict.freekick.hint);
  const setup = useRef<Setup | null>(null);
  const kick = useRef<Kick | null>(null);
  const drag = useRef<Array<{ x: number; y: number }> | null>(null);
  const effects = useRef<Array<(ctx: CanvasRenderingContext2D) => boolean>>([]);

  useEffect(() => {
    setup.current = setupFor(0);
    const ctx = canvas.current!.getContext("2d")!;
    let frame = 0;
    const loop = (now: number) => {
      const s = setup.current!;
      drawPitch(ctx, W, H);
      drawGoal(ctx, GOAL);
      const k = kick.current;
      const p = k ? Math.min(1, (now - k.start) / FLIGHT_MS) : 0;
      // Keeper slides towards the shot once it is on its way.
      const keeperX = k ? s.keeperX + Math.max(-s.reach, Math.min(s.reach, k.tx - s.keeperX)) * Math.min(1, p * 1.5) : s.keeperX;
      drawScaled(ctx, keeperX, LINE_Y, scaleAt(1), (c) => drawPlayer(c, 0, 0, COLORS.navy, { arms: true, gloves: true }));
      const d = k ? Math.min(p, k.stopAt) : 0;
      const ballX = k ? s.ballX + (k.tx - s.ballX) * d + k.curve * 4 * d * (1 - d) : s.ballX;
      const ballH = k ? k.th * d + LIFT * 4 * d * (1 - d) : 0;
      const ballBehindWall = d > WALL_DEPTH;
      const drawWall = () => {
        const sc = scaleAt(WALL_DEPTH);
        for (let i = 0; i < s.wallCount; i++) {
          const x = s.wallX + (i - (s.wallCount - 1) / 2) * 9 * sc;
          drawScaled(ctx, x, groundY(WALL_DEPTH), sc, (c) => drawPlayer(c, 0, 0, COLORS.red));
        }
      };
      // Draw far things first: a ball past the wall goes behind it.
      if (ballBehindWall) drawBall(ctx, ballX, groundY(d) - ballH, 12 * scaleAt(d), d * 8);
      drawWall();
      if (!ballBehindWall) drawBall(ctx, ballX, groundY(d) - ballH, 12 * scaleAt(d), d * 8);
      if (!k) drawScaled(ctx, s.ballX - 12, BALL_Y + 12, 1, (c) => drawPlayer(c, 0, 0, COLORS.orange));
      const path = drag.current;
      if (path) {
        ctx.fillStyle = COLORS.lime;
        for (const pt of path) ctx.fillRect(Math.round(pt.x) - 1, Math.round(pt.y) - 1, 2, 2);
      }
      effects.current = effects.current.filter((step) => step(ctx));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (kick.current || !setup.current) return;
    const p = toLogical(canvas.current!, e);
    if (Math.hypot(p.x - setup.current.ballX, p.y - BALL_Y) > 26) return; // start on the ball
    canvas.current!.setPointerCapture(e.pointerId);
    drag.current = [p];
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drag.current) drag.current.push(toLogical(canvas.current!, e));
  };
  const up = () => {
    const path = drag.current;
    const s = setup.current;
    drag.current = null;
    if (!path || !s || path.length < 3) return;
    const a = { x: s.ballX, y: BALL_Y };
    const b = path[path.length - 1];
    if (a.y - b.y < 30) return; // too short: not a kick
    // Bend: the furthest the swipe strays from the straight line, signed.
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let bend = 0;
    for (const pt of path) {
      const off = ((b.x - a.x) * (a.y - pt.y) - (b.y - a.y) * (a.x - pt.x)) / len;
      if (Math.abs(off) > Math.abs(bend)) bend = off;
    }
    const curve = Math.max(-40, Math.min(40, -bend * 1.6));
    const tx = b.x;
    const th = Math.max(0, LINE_Y - b.y);
    const { outcome, stopAt } = judge(s, tx, th, curve);
    kick.current = { tx, th, curve, start: clock(), outcome, stopAt };
    setQuip(null);
    const scored = outcome === "goal";
    const total = goals + (scored ? 1 : 0);
    setTimeout(() => {
      if (scored) {
        setGoals(total);
        if (motionOn()) effects.current.push(confetti(tx, LINE_Y - th));
      }
      const word = outcome === "wall" ? dict.freekick.wall : dict.penalty[outcome];
      setQuip(scored ? `${word} ${pick(dict.quips.right)}` : `${word} 😬`);
    }, FLIGHT_MS);
    setTimeout(() => {
      if (attempt + 1 >= ATTEMPTS) return onFinish(total);
      kick.current = null;
      setup.current = setupFor(attempt + 1);
      setAttempt(attempt + 1);
    }, FLIGHT_MS + 1300);
  };

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{dict.freekick.attempt(Math.min(attempt + 1, ATTEMPTS), ATTEMPTS)}</span>
        <span>
          {dict.score}: {goals}
        </span>
      </div>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        className="game-canvas"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
      />
      <Quip text={quip} />
    </div>
  );
}

function drawScaled(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, draw: (c: CanvasRenderingContext2D) => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  draw(ctx);
  ctx.restore();
}

export function FreeKick({ lang }: { lang: Lang }) {
  return <GameShell id="freekick" lang={lang} play={(finish) => <Round lang={lang} onFinish={finish} />} />;
}
