"use client";

import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/games/catalog";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";
import { COLORS, confetti, drawBall, drawPitch, motionOn, toLogical } from "./pixel";

const W = 160;
const H = 220;
const GROUND = H - 14;
const SIZE = 24; // the ball, in logical pixels
const MILESTONES = [10, 25, 50, 75, 100, 150, 200];

function Round({ lang, onFinish }: { lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [kicks, setKicks] = useState(0);
  const [quip, setQuip] = useState<string | null>(dict.juggle.start);
  const game = useRef({ x: W / 2, y: H / 2, vx: 0, vy: 0, angle: 0, started: false, over: false, kicks: 0, lastKick: 0 });
  const effects = useRef<Array<(ctx: CanvasRenderingContext2D) => boolean>>([]);

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(2, (now - last) / (1000 / 60)); // in 60 fps frames
      last = now;
      const g = game.current;
      if (g.started && !g.over) {
        g.vy += (0.22 + Math.min(g.kicks, 80) * 0.003) * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.angle += g.vx * 0.06 * dt;
        if (g.x < SIZE / 2 || g.x > W - SIZE / 2) {
          g.x = Math.max(SIZE / 2, Math.min(W - SIZE / 2, g.x));
          g.vx *= -0.8;
        }
        if (g.y < SIZE / 2) {
          g.y = SIZE / 2;
          g.vy = Math.abs(g.vy) * 0.5;
        }
        if (g.y + SIZE / 2 >= GROUND) {
          g.y = GROUND - SIZE / 2;
          g.over = true;
          setQuip(pick(dict.quips.end));
          setTimeout(() => onFinish(g.kicks), 1300);
        }
      }
      drawPitch(ctx, W, H);
      ctx.fillStyle = COLORS.line;
      ctx.fillRect(0, GROUND, W, 1);
      // Shadow: smaller the higher the ball is.
      const shadow = Math.max(4, SIZE - (GROUND - g.y) / 8);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(Math.round(g.x - shadow / 2), GROUND + 2, Math.round(shadow), 2);
      drawBall(ctx, g.x, g.y, SIZE, g.angle);
      effects.current = effects.current.filter((step) => step(ctx));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [dict, onFinish]);

  const kick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = game.current;
    if (g.over) return;
    const p = toLogical(canvas.current!, e);
    const reach = SIZE / 2 + (e.pointerType === "touch" ? 10 : 6);
    if (Math.hypot(p.x - g.x, p.y - g.y) > reach) return;
    const now = performance.now();
    if (now - g.lastKick < 120) return;
    g.lastKick = now;
    g.started = true;
    // Hit it on its left side and it flies right, and the other way round.
    g.vx = Math.max(-3, Math.min(3, (g.x - p.x) * 0.3 + (Math.random() - 0.5) * 0.6));
    g.vy = -6.2;
    g.kicks++;
    setKicks(g.kicks);
    if (MILESTONES.includes(g.kicks)) {
      setQuip(pick(dict.quips.right));
      if (motionOn()) effects.current.push(confetti(g.x, g.y));
    } else if (g.kicks === 1) setQuip(null);
  };

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{dict.list.juggle.name}</span>
        <span>
          {dict.score}: {kicks}
        </span>
      </div>
      <canvas ref={canvas} width={W} height={H} className="game-canvas game-canvas--tall" onPointerDown={kick} />
      <Quip text={quip} />
    </div>
  );
}

export function Juggle({ lang }: { lang: Lang }) {
  return <GameShell id="juggle" lang={lang} play={(finish) => <Round lang={lang} onFinish={finish} />} />;
}
