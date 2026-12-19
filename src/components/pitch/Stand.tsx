"use client";

import { useEffect, useRef } from "react";

/**
 * The stand on the left of the pitch (wide screens only, see globals.css):
 * pixel-art terraces full of little ball fans who bounce, and every ~8s a
 * fan somewhere throws confetti. Drawn on a canvas in Ballzy pixels (one unit
 * = 2 CSS px), redrawn ~12 times a second while the tab is visible.
 */
const UNIT = 2;
const STAND_W = 42; // units: back wall, 4 terraces, railing
const CANVAS_W = 90; // room on the right for the confetti to fly over the pitch
const COLS = 4;
const COL_W = 9;
const ROW_H = 7;
const TICK = 80;

const K = "#141414";
const WALL = "#2b2b28";
const STEP = ["#5f5f5a", "#686862"];
const EDGE = "#85857e";
const CREAM = "#f6f2e6";
const SHADE = "#cbc3ae";
const COLORS = ["#c6f36b", "#ff8a1f", "#f6f2e6", "#ff5a5a", "#4da3ff", "#ffd23f", "#ff7ad9", "#b28dff", "#4de1e1"];

// A fan: a 7×6 ball with two eyes ("C" is the fan's colour).
const FAN = ["..KKK..", ".KCCCK.", "KCKCKCK", "KCCCCCK", ".KCCCK.", "..KKK.."];

/** Stable pseudo-random in [0, 1) per seat, so a resize keeps every fan's colour. */
const seat = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

type Fan = { x: number; y: number; color: string; period: number; phase: number; hype: number };
type Bit = { x: number; y: number; vx: number; vy: number; life: number; color: string };

export function Stand() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = matchMedia("(min-width: 1340px)");
    let fans: Fan[] = [];
    let bits: Bit[] = [];
    let rows = 0;

    const layout = () => {
      rows = Math.ceil(el.clientHeight / UNIT);
      el.width = CANVAS_W;
      el.height = rows;
      fans = [];
      for (let c = 0; c < COLS; c++) {
        for (let y = 2 + (c % 2) * 3, i = 0; y + 6 < rows; y += ROW_H, i++) {
          const n = c * 1000 + i;
          fans.push({
            x: 2 + c * COL_W + 1,
            y,
            color: COLORS[Math.floor(seat(n) * COLORS.length)],
            period: 500 + seat(n + 0.5) * 800,
            phase: seat(n + 0.25) * Math.PI * 2,
            hype: 0,
          });
        }
      }
    };

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, CANVAS_W, rows);
      // Back wall, terraces with a lit step edge, railing on the pitch side.
      px(0, 0, 2, rows, WALL);
      for (let c = 0; c < COLS; c++) {
        const x = 2 + c * COL_W;
        px(x, 0, COL_W, rows, STEP[c % 2]);
        px(x, 0, 1, rows, EDGE);
      }
      px(STAND_W - 4, 0, 4, rows, K);
      px(STAND_W - 3, 0, 1, rows, CREAM);
      px(STAND_W - 2, 0, 1, rows, SHADE);

      for (const f of fans) {
        const bounce = reduce ? 0 : Math.sin((now / f.period) * Math.PI * 2 + f.phase) > 0.2 ? 1 : 0;
        const dy = f.hype > now ? 2 : bounce;
        FAN.forEach((row, ry) => {
          for (let rx = 0; rx < row.length; rx++) {
            const ch = row[rx];
            if (ch !== ".") px(f.x + rx, f.y + ry - dy, 1, 1, ch === "K" ? K : f.color);
          }
        });
      }

      // Confetti: 3×3 pixels with a dark outline, so they show over the crowd
      // too; every other frame they turn edge-on (flutter).
      for (const b of bits) {
        const x = Math.round(b.x);
        const y = Math.round(b.y);
        const flat = b.life % 4 < 2;
        px(x - 1, y - 1, 5, flat ? 3 : 5, K);
        px(x, y, 3, flat ? 1 : 3, b.color);
      }
    };

    // A burst from a random fan in view; the fans around it jump too.
    const burst = (now: number) => {
      const visible = fans.filter((f) => f.y > 4 && f.y < rows - 10);
      const from = visible[Math.floor(Math.random() * visible.length)];
      if (!from) return;
      for (let i = 0; i < 30; i++) {
        bits.push({
          x: from.x + 2,
          y: from.y - 1,
          vx: 0.3 + Math.random() * 3.4, // mostly out over the pitch
          vy: -2.2 - Math.random() * 2.4,
          life: 24 + Math.floor(Math.random() * 12),
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
        });
      }
      for (const f of fans) if (Math.hypot(f.x - from.x, f.y - from.y) < 18) f.hype = now + 700;
    };

    layout();
    draw(performance.now());
    const observer = new ResizeObserver(() => {
      layout();
      draw(performance.now());
    });
    observer.observe(el);
    if (reduce) return () => observer.disconnect();

    let nextBurst = performance.now() + 2000;
    const timer = setInterval(() => {
      if (document.hidden || !wide.matches) return;
      const now = performance.now();
      if (now >= nextBurst) {
        burst(now);
        nextBurst = now + 7000 + Math.random() * 2000;
      }
      bits = bits.filter((b) => {
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.96;
        b.vy = Math.min(b.vy + 0.18, 1.2); // confetti floats down slowly
        return --b.life > 0;
      });
      draw(now);
    }, TICK);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvas} className="pitch-stand" aria-hidden="true" />;
}
