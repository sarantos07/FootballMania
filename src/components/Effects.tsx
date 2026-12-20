"use client";

import Lenis from "lenis";
import { useEffect, useRef } from "react";

// Which elements get which effect. Everything is wired by delegation, so pages need no changes.
const REVEAL = ".card, .standings tbody tr";
const MAGNETIC = ".chip, .lang-toggle a, .site-header__nav a, .cta, button, .magnetic";
const TILT = ".league-card, .stat-tile";
const CLICKABLE = "a, button, [role='button'], label";
const GLOW_RADIUS = 320; // px: cards closer than this to the cursor light up their edge

// React marks the DOM nodes it has hydrated; touching text before that causes hydration errors.
const isHydrated = (el: Element) => Object.keys(el).some((k) => k.startsWith("__reactFiber$"));

/** Counts a "39" / "+35" / "−4" value up from 0 once it is on screen. */
function countUp(el: HTMLElement) {
  if (!isHydrated(el)) {
    requestAnimationFrame(() => countUp(el));
    return;
  }
  const m = /^(\D*)(\d+)$/.exec(el.dataset.count ?? "");
  if (!m) return;
  const [, prefix, digits] = m;
  const target = Number(digits);
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min((now - start) / 700, 1);
    el.textContent = prefix + Math.round(target * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function Effects() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    // The inline <head> script sets "motion" before first paint, but switching
    // language re-renders <html> (a new root layout) and React resets its class.
    if (!reduce) root.classList.add("motion");
    const off: Array<() => void> = [];
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      addEventListener(type, fn, { passive: true });
      off.push(() => removeEventListener(type, fn));
    };

    // Header: shrink + glass once scrolled.
    const onScroll = () => root.classList.toggle("is-scrolled", scrollY > 8);
    onScroll();
    on("scroll", onScroll);

    // Scroll reveal (once per element), staggered within each batch; form dots pop and counters run after.
    // Web Animations instead of classes: the server HTML stays untouched, so hydration never mismatches.
    const io = new IntersectionObserver(
      (entries) => {
        let cards = 0;
        let rows = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          const delay = Math.min(el.tagName === "TR" ? rows++ * 25 : cards++ * 60, 450);
          io.unobserve(el);
          el.animate([{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], {
            duration: 480,
            delay,
            easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)",
            fill: "both",
          });
          el.querySelectorAll(".form-dot").forEach((d, i) =>
            d.animate([{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], {
              duration: 340,
              delay: delay + 180 + i * 60,
              easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
              fill: "both",
            }),
          );
          el.querySelectorAll<HTMLElement>("[data-count]").forEach(countUp);
        }
      },
      { rootMargin: "0px 0px -5% 0px" },
    );
    const seen = new WeakSet<Element>();
    let cardsList: HTMLElement[] = [];
    let magnets: HTMLElement[] = [];
    const scan = () => {
      document.querySelectorAll(REVEAL).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (!reduce) io.observe(el);
      });
      cardsList = [...document.querySelectorAll<HTMLElement>(".card")];
      magnets = [...document.querySelectorAll<HTMLElement>(MAGNETIC)];
    };
    scan();
    // Client-side navigations swap the page content: pick up the new elements.
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    off.push(() => {
      io.disconnect();
      mo.disconnect();
    });

    // Everything below needs a mouse and is pure motion.
    if (!fine || reduce) return () => off.forEach((f) => f());

    const lenis = new Lenis({ duration: 1.1, autoRaf: true, anchors: true });
    off.push(() => lenis.destroy());
    root.classList.add("has-cursor");
    off.push(() => root.classList.remove("has-cursor"));

    let x = -200;
    let y = -200;
    let rx = x;
    let ry = y;
    let magnet: HTMLElement | null = null;
    let tilted: HTMLElement | null = null;

    const glow = () => {
      for (const c of cardsList) {
        const r = c.getBoundingClientRect();
        const near =
          x > r.left - GLOW_RADIUS && x < r.right + GLOW_RADIUS && y > r.top - GLOW_RADIUS && y < r.bottom + GLOW_RADIUS;
        if (near) {
          c.style.setProperty("--ex", `${x - r.left}px`);
          c.style.setProperty("--ey", `${y - r.top}px`);
        } else if (c.style.getPropertyValue("--ex")) {
          c.style.removeProperty("--ex");
          c.style.removeProperty("--ey");
        }
      }
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      root.classList.remove("cursor-out");
      dot.current!.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      spot.current!.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const target = e.target as Element;
      ring.current!.classList.toggle("is-hover", !!target.closest?.(CLICKABLE));
      glow();

      // Magnetic: the button under (or within 10px of) the cursor leans toward it, 4px max (6px for big ones).
      const next =
        magnets.find((m) => {
          const r = m.getBoundingClientRect();
          return x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10;
        }) ?? null;
      if (magnet && magnet !== next) magnet.style.translate = "";
      magnet = next;
      if (magnet) {
        const r = magnet.getBoundingClientRect();
        const max = magnet.matches("button, .cta") ? 6 : 4;
        const clamp = (v: number) => Math.max(-max, Math.min(max, v * 0.25));
        magnet.style.translate = `${clamp(x - (r.left + r.width / 2))}px ${clamp(y - (r.top + r.height / 2))}px`;
      }

      // Tilt: up to 6deg toward the cursor, with a glare spot under it.
      const card = target.closest?.<HTMLElement>(TILT) ?? null;
      if (tilted && tilted !== card) {
        tilted.classList.remove("is-tilting");
        tilted.style.removeProperty("--rx");
        tilted.style.removeProperty("--ry");
      }
      tilted = card;
      if (card) {
        const r = card.getBoundingClientRect();
        const px = (x - r.left) / r.width;
        const py = (y - r.top) / r.height;
        card.classList.add("is-tilting");
        card.style.setProperty("--rx", `${(0.5 - py) * 12}deg`);
        card.style.setProperty("--ry", `${(px - 0.5) * 12}deg`);
        card.style.setProperty("--gx", `${px * 100}%`);
        card.style.setProperty("--gy", `${py * 100}%`);
      }
    };
    on("pointermove", onMove);
    on("scroll", glow);
    const leave = () => root.classList.add("cursor-out");
    document.addEventListener("pointerleave", leave);
    off.push(() => document.removeEventListener("pointerleave", leave));
    on("pointerdown", () => ring.current!.classList.add("is-down"));
    on("pointerup", () => ring.current!.classList.remove("is-down"));

    // The ring trails the dot.
    let frame = requestAnimationFrame(function follow() {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      // Unmounting (e.g. switching language) clears the ref before this loop is cancelled.
      if (!ring.current) return;
      ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = requestAnimationFrame(follow);
    });
    off.push(() => cancelAnimationFrame(frame));

    return () => off.forEach((f) => f());
  }, []);

  return (
    <>
      <div ref={spot} className="spotlight" aria-hidden="true" />
      <div ref={ring} className="cursor-ring" aria-hidden="true" />
      <div ref={dot} className="cursor-dot" aria-hidden="true" />
    </>
  );
}
