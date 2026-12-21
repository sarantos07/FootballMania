"use client";

import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/games/catalog";
import { BOOT_TOP, GROUND, H, SIZE, W, hits, kick, newBall, step, type Ball } from "@/lib/games/juggle";
import { play } from "@/lib/games/sound";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";
import { COLORS, confetti, drawBall, drawPitch, dust, motionOn, toLogical } from "./pixel";

const MILESTONES = [10, 25, 50, 75, 100, 150, 200];
const SWING_MS = 260; // how long the foot shows after a tap
const SQUASH_MS = 160;

type Phase = "ready" | "play" | "over";

function drawGround(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = COLORS.dark;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#3f5c34";
  ctx.fillRect(0, GROUND + 1, W, H - GROUND - 1);
  ctx.fillStyle = "#4f7340";
  for (let x = 0; x < W; x += 24) ctx.fillRect(x, GROUND + 1, 12, H - GROUND - 1);
  ctx.fillStyle = COLORS.lime;
  for (let x = 3; x < W; x += 11) ctx.fillRect(x, GROUND - 1 - (x % 2), 1, 2 + (x % 2)); // blades of grass
}

/** A leg from below the picture, with the top of its boot at (x, y). */
function drawFoot(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const px = (dx: number, dy: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) + dx, Math.round(y) + dy, w, h);
  };
  px(-12, 7, 10, H, COLORS.dark);
  px(-11, 8, 8, 7, COLORS.orange); // sock
  px(-11, 15, 8, H, COLORS.skin);
  px(-13, -1, 28, 10, COLORS.dark);
  px(-12, 0, 26, 8, COLORS.lime); // boot
  px(-12, 6, 26, 2, COLORS.line); // sole
  px(0, 1, 1, 3, COLORS.dark); // laces
  px(3, 1, 1, 3, COLORS.dark);
  px(6, 1, 1, 3, COLORS.dark);
}

function Round({ lang, onFinish }: { lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [kicks, setKicks] = useState(0);
  const [quip, setQuip] = useState<string | null>(dict.juggle.start);
  const ball = useRef<Ball | null>(null);
  const phase = useRef<Phase>("ready");
  const swing = useRef({ x: 0, y: 0, at: -Infinity, hit: false });
  const effects = useRef<Array<(ctx: CanvasRenderingContext2D) => boolean>>([]);

  useEffect(() => {
    const b = (ball.current = newBall());
    const ctx = canvas.current!.getContext("2d")!;
    let frame = 0;
    let end: ReturnType<typeof setTimeout> | undefined;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(2, (now - last) / (1000 / 60)); // in 60 fps frames
      last = now;
      if (phase.current === "play" && step(b, dt)) {
        phase.current = "over";
        play("miss");
        if (motionOn()) effects.current.push(dust(b.x, GROUND));
        setQuip(pick(dict.quips.end));
        end = setTimeout(() => onFinish(b.kicks), 1300);
      }
      drawPitch(ctx, W, H);
      drawGround(ctx);
      // Shadow: smaller the higher the ball is.
      const shadow = Math.max(8, SIZE - (GROUND - b.y) / 8);
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(Math.round(b.x - shadow / 2), GROUND + 4, Math.round(shadow), 3);
      const s = swing.current;
      const since = now - s.at;
      if (phase.current === "ready") drawFoot(ctx, W / 2, BOOT_TOP);
      else if (since < SWING_MS) drawFoot(ctx, s.x, s.y + Math.max(0, since / SWING_MS - 0.3) * 50); // up at once, then away
      const squash = s.hit && since < SQUASH_MS && motionOn() ? 0.22 * (1 - since / SQUASH_MS) : 0;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(1 + squash, 1 - squash);
      drawBall(ctx, 0, 0, SIZE, b.angle);
      ctx.restore();
      effects.current = effects.current.filter((draw) => draw(ctx));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
    };
  }, [dict, onFinish]);

  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = ball.current;
    if (!b || phase.current === "over") return;
    const p = toLogical(canvas.current!, e);
    const first = phase.current === "ready"; // the first tap counts wherever it lands
    const hit = first || hits(b, p.x, p.y, e.pointerType === "touch");
    const foot = hit ? { x: b.x, y: b.y + SIZE / 2 - 2 } : { x: p.x, y: Math.max(p.y, H * 0.5) };
    swing.current = { ...foot, at: performance.now(), hit };
    if (!hit) return; // too early or too far: the foot swings at nothing
    phase.current = "play";
    kick(b, first ? b.x : p.x, Math.random);
    setKicks(b.kicks);
    play("kick");
    if (motionOn()) effects.current.push(dust(foot.x, foot.y));
    if (MILESTONES.includes(b.kicks)) {
      setQuip(pick(dict.quips.right));
      play("goal");
      if (motionOn()) effects.current.push(confetti(b.x, b.y));
    } else if (first) setQuip(null);
  };

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{dict.list.juggle.name}</span>
        <span>
          {dict.score}: {kicks}
        </span>
      </div>
      <canvas ref={canvas} width={W} height={H} className="game-canvas game-canvas--tall" onPointerDown={tap} />
      <Quip text={quip} />
    </div>
  );
}

export function Juggle({ lang }: { lang: Lang }) {
  return <GameShell id="juggle" lang={lang} play={(finish) => <Round lang={lang} onFinish={finish} />} />;
}
