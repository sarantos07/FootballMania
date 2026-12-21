"use client";

import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/games/catalog";
import { BALL_Y, FLIGHT_MS, GOAL, H, LINE_Y, W, WALL_DEPTH, WALL_GAP, ballAt, judge, keeperPose, setupFor, type Outcome, type Setup, type Shot } from "@/lib/games/freekick";
import { play } from "@/lib/games/sound";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";
import { COLORS, confetti, drawBall, drawGoal, drawKeeper, drawPitch, drawPlayer, motionOn, toLogical } from "./pixel";

const ATTEMPTS = 10;
const BALL = 14;

// The clock lives outside render (handlers and the frame loop only).
const clock = () => performance.now();

/** Perspective: 0 at the ball, 1 at the goal line. */
const groundY = (d: number) => BALL_Y + (LINE_Y - BALL_Y) * d;
const scaleAt = (d: number) => 1 - 0.4 * d;

interface Kick extends Shot {
  start: number;
  outcome: Outcome;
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
    setup.current = setupFor(0, Math.random);
    const ctx = canvas.current!.getContext("2d")!;
    let frame = 0;
    const loop = (now: number) => {
      const s = setup.current!;
      drawPitch(ctx, W, H);
      drawGoal(ctx, GOAL);
      const k = kick.current;
      const ms = k ? now - k.start : 0;
      const p = Math.min(1, ms / FLIGHT_MS);
      const sway = !k && motionOn() ? Math.round(Math.sin(now / 260)) : 0; // on his toes
      const keeper = keeperPose({ ...s, keeperX: s.keeperX + sway }, k ?? { tx: s.keeperX, th: 14, curve: 0 }, k?.outcome ?? "wall", ms);
      const stretched = k && k.outcome !== "wall" ? Math.max(0, Math.min(1, (ms - s.delay) / 150)) : 0;
      drawKeeper(ctx, keeper, LINE_Y, 1 - stretched);
      const d = k ? Math.min(p, k.outcome === "wall" ? WALL_DEPTH : 1) : 0;
      const flight = k ? ballAt(s, k, d) : { x: s.ballX, h: 0 };
      // Once saved, the ball stays in his gloves as he lands.
      const ball = k?.outcome === "saved" && p === 1 ? { x: keeper.gloveX, y: LINE_Y - keeper.gloveH } : { x: flight.x, y: groundY(d) - flight.h };
      const showBall = () => drawBall(ctx, ball.x, ball.y, BALL * scaleAt(d), d * 8);
      // Draw far things first: a ball past the wall goes behind it.
      if (d > WALL_DEPTH) showBall();
      for (let i = 0; i < s.wallCount; i++) {
        const x = s.wallX + (i - (s.wallCount - 1) / 2) * WALL_GAP;
        drawScaled(ctx, x, groundY(WALL_DEPTH), 1.3, (c) => drawPlayer(c, 0, 0, COLORS.red));
      }
      if (d <= WALL_DEPTH) showBall();
      if (!k) drawScaled(ctx, s.ballX - 16, BALL_Y + 14, 1.5, (c) => drawPlayer(c, 0, 0, COLORS.orange));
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
    const outcome = judge(s, { tx, th, curve });
    kick.current = { tx, th, curve, start: clock(), outcome };
    setQuip(null);
    play("kick");
    const scored = outcome === "goal";
    const total = goals + (scored ? 1 : 0);
    setTimeout(() => {
      play(scored ? "goal" : "miss");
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
      setup.current = setupFor(attempt + 1, Math.random);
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
