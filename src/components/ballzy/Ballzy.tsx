"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Lang, t } from "@/lib/i18n";
import { BODIES, HEADS, toRuns, type BodyName, type HeadName } from "./sprite";

const BAND = 96; // one background stripe (globals.css body background)
const HOP_EVERY = BAND * 6;
const SLEEP_AFTER = 30_000;
const CLOSE_AFTER = 12_000;
const SEEN_KEY = "ballzy-seen";

const bodyNames = Object.keys(BODIES) as BodyName[];
const headNames = Object.keys(HEADS) as HeadName[];

function Sprite() {
  const rects = (runs: ReturnType<typeof toRuns>) =>
    runs.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />);
  return (
    <svg className="ballzy__sprite" viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
      {bodyNames.map((n) => (
        <g key={n} data-body={n} display={n === "stand" ? undefined : "none"}>
          {rects(toRuns(BODIES[n], 0, 11))}
        </g>
      ))}
      <g className="ballzy__headwrap">
        <g className="ballzy__head">
          {headNames.map((n) => (
            <g key={n} data-head={n} display={n === "normal" ? undefined : "none"}>
              {rects(toRuns(HEADS[n], 6, 0, true))}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

type Engine = { talk: (on: boolean) => void; poke: () => void; stop: () => void };

/** Everything that moves: frames, idle routine, sleep, scroll hops and landing. Runs after hydration only. */
function startEngine(el: HTMLElement): Engine {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = matchMedia("(min-width: 1340px)");
  const mover = el.querySelector<HTMLElement>(".ballzy__mover")!;
  const hopper = el.querySelector<HTMLElement>(".ballzy__hop")!;
  const sprite = el.querySelector<SVGSVGElement>(".ballzy__sprite")!;
  const headwrap = el.querySelector<SVGGElement>(".ballzy__headwrap")!;
  const bodies = new Map([...el.querySelectorAll<SVGGElement>("[data-body]")].map((g) => [g.dataset.body as BodyName, g]));
  const heads = new Map([...el.querySelectorAll<SVGGElement>("[data-head]")].map((g) => [g.dataset.head as HeadName, g]));

  let body: BodyName = "stand";
  let head: HeadName = "normal";
  const frame = (b?: BodyName | null, h?: HeadName | null) => {
    if (b && b !== body) {
      bodies.get(body)?.setAttribute("display", "none");
      bodies.get(b)?.removeAttribute("display");
      body = b;
      headwrap.setAttribute("transform", b === "sit" ? "translate(0 3)" : "");
    }
    if (h && h !== head) {
      heads.get(head)?.setAttribute("display", "none");
      heads.get(h)?.removeAttribute("display");
      head = h;
    }
  };

  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const cancel = (id: number | undefined) => {
    if (id === undefined) return;
    clearTimeout(id);
    timers.delete(id);
  };

  let state: "idle" | "air" | "sleep" = "idle";
  let talking = false;
  let lastActive = Date.now();

  // A sequence of frames; starting a new one (or calling stopSeq) cancels the old.
  let seq = 0;
  const play = (steps: Array<[BodyName | null, HeadName | null, number]>, done?: () => void) => {
    const id = ++seq;
    const step = (i: number) => {
      if (id !== seq) return;
      if (i === steps.length) return done?.();
      const [b, h, ms] = steps[i];
      frame(b, h);
      later(() => step(i + 1), ms);
    };
    step(0);
  };
  const stopSeq = () => {
    seq++;
    el.classList.remove("is-juggling", "is-spinning");
  };

  const IDLE: Array<() => void> = [
    () => play([[null, "lookL", 700], [null, "lookR", 700], [null, "normal", 0]]),
    () =>
      play([
        ["wave", null, 180], ["stand", null, 160], ["wave", null, 180],
        ["stand", null, 160], ["wave", null, 180], ["stand", null, 0],
      ]),
    () => {
      el.classList.add("is-juggling");
      play(
        [["run1", null, 300], ["stand", null, 300], ["run1", null, 300], ["stand", null, 300], ["run1", null, 300], ["stand", null, 300]],
        () => el.classList.remove("is-juggling"),
      );
    },
    () => {
      el.classList.add("is-spinning");
      later(() => el.classList.remove("is-spinning"), 750);
    },
  ];

  const scheduleIdle = () =>
    later(() => {
      if (state === "idle" && !talking) IDLE[Math.floor(Math.random() * IDLE.length)]();
      scheduleIdle();
    }, 4000 + Math.random() * 4000);

  const scheduleBlink = () =>
    later(() => {
      if (state === "idle" && !talking && head === "normal") {
        frame(null, "blink");
        later(() => head === "blink" && frame(null, "normal"), 130);
      }
      scheduleBlink();
    }, 2500 + Math.random() * 2500);

  const sleep = () => {
    stopSeq();
    state = "sleep";
    frame("sit", "sleep");
    el.classList.add("is-sleeping");
  };
  const wake = () => {
    lastActive = Date.now();
    if (state !== "sleep") return;
    state = "idle";
    el.classList.remove("is-sleeping");
    frame("stand", "normal");
    hopper.animate([{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 0" }], { duration: 320, easing: "ease-out" });
  };

  // Resting spot: the stripe edge nearest to the feet, within a range that keeps
  // Ballzy clear of the header (top-right) or the screen edge (bottom-right).
  let dy = 0;
  const restingDy = () => {
    const feet = el.getBoundingClientRect().bottom;
    const [min, max] = wide.matches ? [-12, BAND - 12] : [12 - BAND, 12];
    const n = Math.floor((feet + scrollY) / BAND);
    const options = [n, n + 1].map((k) => k * BAND - scrollY - feet).filter((d) => d >= min && d <= max);
    return options.sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0;
  };
  const moveTo = (next: number, animate: boolean) => {
    if (animate) {
      mover.animate([{ transform: `translateY(${dy}px)` }, { transform: `translateY(${next}px)` }], {
        duration: 200,
        easing: "cubic-bezier(0.5, 0, 1, 1)",
      });
    }
    mover.style.transform = `translateY(${next}px)`;
    dy = next;
  };

  const hop = () => {
    frame("air", "normal");
    hopper.animate(
      [
        { translate: "0 0", easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
        { translate: "0 -34px", offset: 0.45, easing: "cubic-bezier(0.6, 0, 0.8, 0.2)" },
        { translate: "0 0" },
      ],
      { duration: 480 },
    );
    later(() => state === "air" && frame("fall", null), 220);
  };

  const land = () => {
    state = "idle";
    el.classList.remove("is-air");
    moveTo(restingDy(), true);
    later(() => {
      frame("stand", "normal");
      sprite.animate(
        [{ transform: "scale(1.2, 0.78)" }, { transform: "scale(0.94, 1.06)", offset: 0.55 }, { transform: "none" }],
        { duration: 300, easing: "ease-out" },
      );
      el.classList.remove("is-dusting");
      void el.offsetWidth; // restart the dust animation
      el.classList.add("is-dusting");
      lastActive = Date.now();
    }, 200);
  };

  let lastY = scrollY;
  let acc = 0;
  let stopTimer: number | undefined;
  const onScroll = () => {
    const d = scrollY - lastY;
    lastY = scrollY;
    if (!d) return;
    lastActive = Date.now();
    if (state !== "air") {
      if (state === "sleep") el.classList.remove("is-sleeping");
      stopSeq();
      state = "air";
      el.classList.add("is-air");
      acc = HOP_EVERY; // take off straight away
    }
    acc += Math.abs(d);
    if (acc >= HOP_EVERY) {
      acc %= HOP_EVERY;
      hop();
    }
    cancel(stopTimer);
    stopTimer = later(land, 180);
  };
  const onResize = () => state === "idle" && moveTo(restingDy(), false);

  moveTo(restingDy(), false);
  const offs: Array<() => void> = [];
  if (!reduce) {
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    el.addEventListener("pointerenter", wake);
    offs.push(
      () => removeEventListener("scroll", onScroll),
      () => removeEventListener("resize", onResize),
      () => el.removeEventListener("pointerenter", wake),
    );
    scheduleIdle();
    scheduleBlink();
    const sleepCheck = setInterval(() => {
      if (state === "idle" && !talking && Date.now() - lastActive > SLEEP_AFTER) sleep();
    }, 1000);
    offs.push(() => clearInterval(sleepCheck));
  }

  let mouth: number | undefined;
  return {
    poke: wake,
    talk(on) {
      if (reduce || on === talking) return;
      talking = on;
      clearInterval(mouth);
      if (on) {
        wake();
        stopSeq();
        frame("stand", "talk");
        mouth = window.setInterval(() => frame(null, head === "talk" ? "normal" : "talk"), 130);
      } else {
        frame(null, "normal");
        lastActive = Date.now();
      }
    },
    stop() {
      offs.forEach((f) => f());
      timers.forEach(clearTimeout);
      clearInterval(mouth);
    },
  };
}

function pickFact(list: string[]): string {
  let seen: number[] = [];
  try {
    seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
  } catch {}
  if (seen.length >= list.length) seen = [];
  const pool = list.map((_, i) => i).filter((i) => !seen.includes(i));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, pick]));
  } catch {}
  return list[pick];
}

export function Ballzy({ lang }: { lang: Lang }) {
  const dict = t(lang).ballzy;
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const facts = useRef<{ lang: Lang; list: string[] } | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    engine.current = startEngine(root.current!);
    return () => engine.current?.stop();
  }, []);

  const next = useCallback(async () => {
    if (facts.current?.lang !== lang) {
      const mod = lang === "el" ? await import("@/data/facts/el.json") : await import("@/data/facts/en.json");
      facts.current = { lang, list: mod.default };
    }
    const fact = pickFact(facts.current.list);
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setText(fact);
    setShown(instant ? fact.length : 0);
  }, [lang]);

  const close = useCallback(() => {
    setText(null);
    engine.current?.talk(false);
  }, []);

  // Switching language closes the bubble (the fact is in the old language).
  useEffect(close, [lang, close]);

  // Typewriter.
  const typing = text !== null && shown < text.length;
  useEffect(() => {
    if (!typing) {
      engine.current?.talk(false);
      return;
    }
    engine.current?.talk(true);
    const id = setInterval(() => setShown((n) => n + 1), 22);
    return () => clearInterval(id);
  }, [typing]);

  // Close on Esc, on a click elsewhere, and 12s after the text is out (not while hovered).
  useEffect(() => {
    if (text === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close();
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onDown);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onDown);
    };
  }, [text, close]);
  useEffect(() => {
    if (text === null || typing || hover) return;
    const id = setTimeout(close, CLOSE_AFTER);
    return () => clearTimeout(id);
  }, [text, typing, hover, close]);

  return (
    <div ref={root} className="ballzy">
      <button
        type="button"
        className="ballzy__hit"
        aria-label={dict.label}
        aria-expanded={text !== null}
        onClick={() => {
          engine.current?.poke();
          void next();
        }}
      >
        <span className="ballzy__mover">
          <span className="ballzy__hop">
            <Sprite />
            <span className="ballzy__ball" aria-hidden="true" />
          </span>
          <span className="ballzy__dust" aria-hidden="true">
            <i /> <i /> <i /> <i />
          </span>
          <span className="ballzy__zzz" aria-hidden="true">
            <i>Z</i>
            <i>z</i>
            <i>z</i>
          </span>
        </span>
      </button>
      {text !== null && (
        <div
          className="ballzy__bubble"
          role="status"
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => setHover(false)}
        >
          <span className="ballzy__name">Ballzy</span>
          <p className={typing ? "ballzy__text is-typing" : "ballzy__text"} onClick={() => setShown(text.length)}>
            <span aria-hidden="true">
              {text.slice(0, shown)}
              <span className="ballzy__ghost">{text.slice(shown)}</span>
            </span>
            <span className="visually-hidden">{text}</span>
          </p>
          <div className="ballzy__actions">
            <button type="button" className="ballzy__more" onClick={() => void next()}>
              {dict.more}
            </button>
            <button type="button" className="ballzy__close" aria-label={dict.close} onClick={close}>
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
