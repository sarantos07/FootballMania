"use client";

import { useEffect, useRef } from "react";

/**
 * Little ball players in two teams passing a ball about in the margins beside
 * the home page's content (one group per side, none where there is no room).
 * Each group has a canvas exactly as wide as its free margin, so it can never
 * reach the content. Same pixels as the fans in Stand.tsx: one unit = 2 CSS px.
 */
const UNIT = 2;
const PW = 9; // a player, in units (a fan is 7 wide)
const PH = 11;
const GAP = 8; // CSS px kept clear beside the content and the stand
const STAND_PX = 84; // the stand's width (>=1340px, see Stand.tsx)
const MIN_W = 40; // CSS px: a narrower margin stays empty
const MIN_H = 260;
const FRAME_MS = 32;

const K = "#141414";
const WHITE = "#f6f2e6";
const TEAMS = ["#c6f36b", "#ff8a1f"];
// "C" is the team's colour; the last two rows are the legs, one row set per step.
const BODY = ["..KKKKK..", ".KCCCCCK.", "KCCCCCCCK", "KCKCCCKCK", "KCKCCCKCK", "KCCCCCCCK", ".KCCKCCK.", "..KKKKK.."];
const LEGS = [
  ["..K...K..", ".WW...WW.", "........."],
  ["..K...K..", "..K..WW..", ".WW......"],
];
const BALL = [".KKK.", "KWWWK", "KWKWK", "KWWWK", ".KKK."];

type Player = { x: number; y: number; fx: number; fy: number; team: number; phase: number; moving: boolean };
type Box = { left: number; width: number; top: number; bottom: number };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** The free margin on one side of the content, or null when it is too small. */
function freeBox(side: "left" | "right", main: HTMLElement): Box | null {
  const r = main.getBoundingClientRect();
  const style = getComputedStyle(main);
  const vw = document.documentElement.clientWidth;
  const stand = matchMedia("(min-width: 1340px)").matches ? STAND_PX : 0;
  const left = side === "left" ? stand + GAP : r.right - parseFloat(style.paddingRight) + GAP;
  const right = side === "left" ? r.left + parseFloat(style.paddingLeft) - GAP : vw - GAP;
  let top = (document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0) + GAP;
  let bottom = innerHeight - GAP;
  // Leave Ballzy his spot: use the bigger part of the margin above or below him.
  const b = document.querySelector(".ballzy")?.getBoundingClientRect();
  if (b && b.right > left && b.left < right) {
    if (b.top - top > bottom - b.bottom) bottom = b.top - 2 * GAP;
    else top = b.bottom + 2 * GAP;
  }
  return right - left >= MIN_W && bottom - top >= MIN_H ? { left, width: right - left, top, bottom } : null;
}

/** One group on one canvas. `draw` moves it by `dt` (0 = keep still) and paints it. */
function makeGroup(el: HTMLCanvasElement, count: number, seed: number) {
  const ctx = el.getContext("2d")!;
  const players: Player[] = Array.from({ length: count }, (_, i) => ({
    x: 0,
    y: -1,
    fx: i % 2 ? 0.85 : 0.15, // zigzag down the margin
    fy: (i + 0.5) / count,
    team: (Math.floor(i / 2) + i + seed) % 2,
    phase: i * 2.1 + seed,
    moving: false,
  }));
  const ball = { from: 0, to: 0, t: 1, frames: 1, sx: 0, sy: 0, hold: 30 };
  const feet = (p: Player) => ({ x: p.x + (p.fx < 0.5 ? PW : -5), y: p.y + PH - 5 });

  const sprite = (rows: string[], x: number, y: number, color: string) =>
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === ".") continue;
        ctx.fillStyle = ch === "K" ? K : ch === "W" ? WHITE : color;
        ctx.fillRect(Math.round(x) + rx, Math.round(y) + ry, 1, 1);
      }
    });

  return (now: number, dt: number, box: Box, scrolled: number) => {
    const w = el.width;
    const top = box.top / UNIT;
    const room = (box.bottom - box.top) / UNIT - PH;
    for (const p of players) {
      const tx = p.fx * (w - PW) + Math.sin(now / 1700 + p.phase) * w * 0.12;
      const ty = top + p.fy * room + Math.cos(now / 2300 + p.phase * 1.7) * 9;
      if (p.y < 0 || !dt) {
        p.x = clamp(tx, 0, w - PW);
        p.y = ty;
        p.moving = false;
        continue;
      }
      // They stand on the grass: it scrolls away under them and they run back into view.
      p.y = clamp(p.y - scrolled, top - 40, top + room + 40);
      const dx = clamp(tx, 0, w - PW) - p.x;
      const dy = ty - p.y;
      const speed = Math.min(1, 0.05 * dt);
      p.x += dx * speed;
      p.y += dy * speed;
      p.moving = Math.hypot(dx, dy) > 3;
    }
    // Pass: usually to a team-mate, now and then the other team gets it.
    const to = players[ball.to];
    if (dt) {
      ball.sy -= scrolled;
      if (ball.t < 1) ball.t = Math.min(1, ball.t + dt / ball.frames);
      else if ((ball.hold -= dt) <= 0) {
        const steal = Math.random() < 0.2;
        const near = players
          .map((p, i) => ({ i, p, d: Math.hypot(p.x - to.x, p.y - to.y) }))
          .filter(({ i, p }) => i !== ball.to && (p.team === to.team) !== steal)
          .sort((a, b) => a.d - b.d);
        const next = near[Math.floor(Math.random() * Math.min(2, near.length))];
        if (next) {
          const s = feet(to);
          Object.assign(ball, { from: ball.to, to: next.i, t: 0, frames: 18 + next.d / 5, sx: s.x, sy: s.y, hold: 25 + Math.random() * 35 });
        }
      }
    }
    ctx.clearRect(0, 0, w, el.height);
    for (const p of players) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y) + PH - 1, PW - 2, 2);
      sprite(BODY, p.x, p.y, TEAMS[p.team]);
      sprite(LEGS[dt && p.moving ? Math.floor(now / 130) % 2 : 0], p.x, p.y + 8, TEAMS[p.team]);
    }
    const end = feet(players[ball.to]);
    const x = ball.t < 1 ? ball.sx + (end.x - ball.sx) * ball.t : end.x;
    const y = ball.t < 1 ? ball.sy + (end.y - ball.sy) * ball.t : end.y;
    sprite(BALL, clamp(x, 0, w - 5), y - Math.sin(ball.t * Math.PI) * 5, WHITE);
  };
}

export function PitchPlayers() {
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const main = leftRef.current!.parentElement!.querySelector<HTMLElement>("main")!;
    const sides = [
      { side: "left" as const, el: leftRef.current! },
      { side: "right" as const, el: rightRef.current! },
    ];
    let groups: Array<{ draw: ReturnType<typeof makeGroup>; box: Box }> = [];
    let key = "";

    // Measured a few times a second too: the header shrinks and Ballzy moves without a resize.
    const layout = () => {
      const found = sides.map((s) => ({ ...s, box: freeBox(s.side, main) }));
      const count = found.every((f) => f.box) ? 4 : 6;
      const next = `${innerHeight}:${count}:${found.map((f) => f.box && `${f.box.left},${f.box.width}`).join("|")}`;
      if (next !== key) {
        key = next;
        groups = [];
        found.forEach(({ el, box }, i) => {
          el.style.display = box ? "block" : "none";
          if (!box) return;
          el.width = Math.floor(box.width / UNIT);
          el.height = Math.ceil(innerHeight / UNIT);
          Object.assign(el.style, { left: `${box.left}px`, width: `${el.width * UNIT}px`, height: `${el.height * UNIT}px` });
          groups.push({ draw: makeGroup(el, count, i), box });
        });
      } else {
        let g = 0;
        for (const f of found) if (f.box) groups[g++].box = f.box;
      }
    };

    let frame = 0;
    let last = 0;
    let measured = -Infinity;
    let lastScroll = scrollY;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop); // the browser pauses it while the tab is hidden
      if (now - last < FRAME_MS) return;
      if (now - measured > 400) {
        measured = now;
        layout();
      }
      const moving = document.documentElement.classList.contains("motion");
      const dt = moving ? Math.min(3, (now - last) / (1000 / 60)) : 0;
      const scrolled = (scrollY - lastScroll) / UNIT;
      last = now;
      lastScroll = scrollY;
      for (const g of groups) g.draw(moving ? now : 0, dt, g.box, scrolled);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      <canvas ref={leftRef} className="pitch-players" aria-hidden="true" />
      <canvas ref={rightRef} className="pitch-players" aria-hidden="true" />
    </>
  );
}
