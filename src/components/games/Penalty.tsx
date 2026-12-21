"use client";

import { useEffect, useRef, useState } from "react";
import { pick } from "@/lib/games/catalog";
import { play } from "@/lib/games/sound";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";
import { COLORS, confetti, drawBall, drawGoal, drawPitch, drawPlayer, motionOn, toLogical } from "./pixel";

const W = 240;
const H = 160;
const GOAL = { x: 60, y: 30, w: 120, h: 44 };
const SPOT = { x: 120, y: 138 };
const FLIGHT_MS = 450;
const PAUSE_MS = 1100;

type Kick = "G" | "M"; // goal, no goal
type Zone = -1 | 0 | 1; // left, centre, right (as seen on screen)
type Outcome = "goal" | "saved" | "miss" | "post";

interface Shot {
  from: { x: number; y: number };
  to: { x: number; y: number };
  start: number;
  keeperZone: Zone;
  outcome: Outcome;
  byPlayer: boolean;
}

const zoneOf = (x: number): Zone => (x < GOAL.x + GOAL.w / 3 ? -1 : x > GOAL.x + (2 * GOAL.w) / 3 ? 1 : 0);
const zoneX = (z: Zone) => GOAL.x + GOAL.w / 2 + z * (GOAL.w / 3);
const ease = (p: number) => 1 - (1 - p) ** 2;
/** Clock for the animation (outside render: called from handlers and the frame loop only). */
const clock = () => performance.now();
const chance = (p: number) => Math.random() < p;
const random = () => Math.random();

/** Who has won, if anyone: best of five, then sudden death in pairs. */
function verdict(you: Kick[], cpu: Kick[]): "win" | "lose" | null {
  const goals = (k: Kick[]) => k.filter((x) => x === "G").length;
  const [y, c] = [goals(you), goals(cpu)];
  if (you.length <= 5 && cpu.length <= 5) {
    if (y + (5 - you.length) < c) return "lose";
    if (c + (5 - cpu.length) < y) return "win";
    return null;
  }
  if (you.length === cpu.length && y !== c) return y > c ? "win" : "lose";
  return null;
}

/**
 * What happens to a shot at `to`: wide or over, off the woodwork, saved when the
 * keeper dives the right way (the top corners are out of his reach), else a goal.
 */
function judge(to: { x: number; y: number }, keeperZone: Zone): Outcome {
  const inX = to.x >= GOAL.x && to.x <= GOAL.x + GOAL.w;
  const inY = to.y >= GOAL.y;
  const nearPost = Math.abs(to.x - GOAL.x) <= 2 || Math.abs(to.x - GOAL.x - GOAL.w) <= 2 || Math.abs(to.y - GOAL.y) <= 2;
  if (nearPost && to.y <= GOAL.y + GOAL.h) return "post";
  if (!inX || !inY) return "miss";
  const zone = zoneOf(to.x);
  const topCorner = zone !== 0 && to.y < GOAL.y + 12;
  return zone === keeperZone && !topCorner ? "saved" : "goal";
}

function Dots({ kicks, label }: { kicks: Kick[]; label: string }) {
  const shown = Math.max(5, kicks.length);
  return (
    <div className="pk-row">
      <span className="label-m">{label}</span>
      <span className="pk-dots">
        {Array.from({ length: shown }, (_, i) => (
          <span key={i} className="pk-dot" data-kick={kicks[i]} />
        ))}
      </span>
    </div>
  );
}

function Round({ lang, onFinish }: { lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [you, setYou] = useState<Kick[]>([]);
  const [cpu, setCpu] = useState<Kick[]>([]);
  const [phase, setPhase] = useState<"aim" | "keep" | "flight" | "won">("aim");
  const [wins, setWins] = useState(0);
  const [quip, setQuip] = useState<string | null>(dict.penalty.aim);
  const shot = useRef<Shot | null>(null);
  const phaseRef = useRef(phase);
  const aimStart = useRef(0);
  useEffect(() => {
    phaseRef.current = phase;
    if (phase === "aim") aimStart.current = clock(); // the target starts moving again
  }, [phase]);
  const effects = useRef<Array<(ctx: CanvasRenderingContext2D) => boolean>>([]);
  const sudden = you.length >= 5 && cpu.length >= 5;
  // Harder after every win and in sudden death.
  const level = wins + (sudden ? 2 : 0);

  const crosshair = (now: number) => {
    const s = (now - aimStart.current) / 1000;
    const speed = 1 + Math.min(level, 8) * 0.1;
    return {
      // Swings a little past the posts and the bar: shoot at the wrong moment and it's wide.
      x: GOAL.x + GOAL.w / 2 + (GOAL.w / 2 + 6) * Math.sin(s * 1.7 * speed),
      y: Math.min(GOAL.y + GOAL.h - 3, GOAL.y + GOAL.h / 2 + (GOAL.h / 2 + 3) * Math.sin(s * 2.6 * speed + 1)),
    };
  };

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    let frame = 0;
    const loop = (now: number) => {
      drawPitch(ctx, W, H);
      ctx.fillStyle = COLORS.line;
      ctx.fillRect(SPOT.x - 1, SPOT.y + 6, 3, 2); // penalty spot
      drawGoal(ctx, GOAL);
      const s = shot.current;
      const p = s ? Math.min(1, (now - s.start) / FLIGHT_MS) : 0;
      // Keeper: the computer's (navy) when you shoot, yours (orange) when you keep.
      const keeperShirt = phaseRef.current === "keep" || (s && !s.byPlayer) ? COLORS.orange : COLORS.navy;
      const dive = s ? s.keeperZone * Math.min(1, p * 1.6) : 0;
      drawPlayer(ctx, GOAL.x + GOAL.w / 2 + dive * (GOAL.w / 3), GOAL.y + GOAL.h, keeperShirt, { dive, arms: true, gloves: true });
      // Taker, behind the ball.
      const takerShirt = phaseRef.current === "keep" || (s && !s.byPlayer) ? COLORS.navy : COLORS.orange;
      drawPlayer(ctx, SPOT.x - 14, SPOT.y + 14, takerShirt);
      if (s) {
        const e = ease(p);
        drawBall(ctx, s.from.x + (s.to.x - s.from.x) * e, s.from.y + (s.to.y - s.from.y) * e, 12 - 5 * e, e * 6);
      } else drawBall(ctx, SPOT.x, SPOT.y, 12);
      if (phaseRef.current === "aim") {
        const c = crosshair(now);
        ctx.strokeStyle = COLORS.lime;
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(c.x) - 4.5, Math.round(c.y) - 4.5, 9, 9);
        ctx.fillStyle = COLORS.lime;
        ctx.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 1, 2, 2);
      }
      effects.current = effects.current.filter((step) => step(ctx));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  });

  /** After a shot: record it, say something, then the next kick or the end. */
  const settle = (byPlayer: boolean, outcome: Outcome, to: { x: number; y: number }) => {
    const scored = outcome === "goal";
    const nextYou = byPlayer ? [...you, scored ? "G" : "M"] as Kick[] : you;
    const nextCpu = byPlayer ? cpu : ([...cpu, scored ? "G" : "M"] as Kick[]);
    setTimeout(() => {
      setYou(nextYou);
      setCpu(nextCpu);
      const good = byPlayer === scored; // your goal, or their miss
      setQuip(good ? `${dict.penalty[outcome]} ${pick(dict.quips.right)}` : `${dict.penalty[outcome]} 😬`);
      play(good && scored ? "goal" : "miss");
      if (good && scored && motionOn()) effects.current.push(confetti(to.x, to.y));
    }, FLIGHT_MS);
    setTimeout(() => {
      shot.current = null;
      const v = verdict(nextYou, nextCpu);
      if (v === "lose") return onFinish(wins);
      if (v === "win") {
        setWins((w) => w + 1);
        setQuip(dict.penalty.win);
        return setPhase("won");
      }
      const suddenNow = nextYou.length >= 5 && nextCpu.length >= 5 && nextYou.length === nextCpu.length;
      if (byPlayer) {
        setPhase("keep");
        setQuip(dict.penalty.keep);
      } else {
        setPhase("aim");
        setQuip(suddenNow && nextYou.length === 5 ? dict.penalty.suddenDeath : dict.penalty.aim);
      }
    }, FLIGHT_MS + PAUSE_MS);
  };

  const shoot = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase === "keep") {
      // Tapping the left, middle or right of the goal works as well as the buttons.
      const x = toLogical(canvas.current!, e).x;
      return keep(x < W / 3 ? -1 : x > (2 * W) / 3 ? 1 : 0);
    }
    if (phase !== "aim") return;
    const to = crosshair(clock());
    // The computer's keeper guesses right a third of the time, more as you win.
    const smart = Math.min(0.55, 0.33 + level * 0.03);
    const keeperZone: Zone = chance(smart) ? zoneOf(to.x) : pick([-1, 0, 1] as Zone[]);
    const outcome = judge(to, keeperZone);
    shot.current = { from: SPOT, to, start: clock(), keeperZone, outcome, byPlayer: true };
    setPhase("flight");
    setQuip(null);
    play("kick");
    settle(true, outcome, to);
  };

  const keep = (zone: Zone) => {
    if (phase !== "keep") return;
    // The computer: aims at a random spot, misses less as you win.
    const missChance = Math.max(0.05, 0.14 - level * 0.015);
    const aimZone = pick([-1, 0, 1] as Zone[]);
    const wide = chance(missChance);
    const to = {
      x: wide ? pick([GOAL.x - 8, GOAL.x + GOAL.w + 8]) : zoneX(aimZone) + (random() - 0.5) * (GOAL.w / 3 - 8),
      y: GOAL.y + 4 + random() * (GOAL.h - 8),
    };
    const outcome = judge(to, zone);
    shot.current = { from: SPOT, to, start: clock(), keeperZone: zone, outcome, byPlayer: false };
    setPhase("flight");
    setQuip(null);
    play("kick");
    settle(false, outcome, to);
  };

  const nextMatch = () => {
    play("whistle");
    setYou([]);
    setCpu([]);
    setPhase("aim");
    setQuip(dict.penalty.aim);
  };

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{sudden ? dict.penalty.suddenDeath : dict.list.penalty.name}</span>
        <span>
          {dict.streak}: {wins}
        </span>
      </div>
      <div className="pk-board">
        <Dots kicks={you} label={dict.penalty.you} />
        <Dots kicks={cpu} label={dict.penalty.cpu} />
      </div>
      <canvas ref={canvas} width={W} height={H} className="game-canvas" onPointerDown={shoot} />
      {phase === "keep" && (
        <div className="game-options game-options--3">
          {([-1, 0, 1] as Zone[]).map((z) => (
            <button key={z} type="button" className="game-btn label-m" onClick={() => keep(z)}>
              {z === -1 ? `← ${dict.penalty.left}` : z === 1 ? `${dict.penalty.right} →` : dict.penalty.center}
            </button>
          ))}
        </div>
      )}
      {phase === "won" && (
        <button type="button" className="game-btn game-btn--primary label-m" style={{ alignSelf: "center" }} onClick={nextMatch}>
          {dict.penalty.next} ▸
        </button>
      )}
      <Quip text={quip} />
    </div>
  );
}

export function Penalty({ lang }: { lang: Lang }) {
  return <GameShell id="penalty" lang={lang} play={(finish) => <Round lang={lang} onFinish={finish} />} />;
}
