"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchIndex } from "@/app/api/search/route";
import { paths } from "@/lib/paths";
import type { Lang } from "@/lib/i18n";
import { Flag, LeagueLogo } from "./LeagueMarks";

type Labels = { open: string; placeholder: string; empty: string; leagues: string; teams: string };

/** Lowercase, no accents (Greek tonos included), so "ολυμπιακος" finds "Ολυμπιακός". */
function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase();
}

let indexPromise: Promise<SearchIndex> | null = null;
function loadIndex(): Promise<SearchIndex> {
  indexPromise ??= fetch("/api/search").then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<SearchIndex>;
  });
  indexPromise.catch(() => (indexPromise = null)); // retry on the next open
  return indexPromise;
}

/** Header search: a button that opens a panel to find a competition or a team. */
export function Search({ lang, labels }: { lang: Lang; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [active, setActive] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    loadIndex().then(setIndex, () => setIndex(null));
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // "/" opens the search from anywhere (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !open && !/^(input|textarea|select)$/i.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!index || q.length < 2) return [];
    const hit = (...texts: Array<string | undefined>) => texts.some((s) => s && fold(s).includes(q));
    const leagues = index.leagues
      .filter((l) => hit(l.name, l.country.el, l.country.en, l.code))
      .slice(0, 5)
      .map((l) => ({ kind: "league" as const, key: l.code, href: paths.league(lang, l.code), l }));
    const seen = new Set<string>();
    const teams = index.teams
      .filter((t) => hit(t.name, t.nameEl, t.fullName))
      .filter((t) => !seen.has(t.code + t.slug) && seen.add(t.code + t.slug))
      .slice(0, 8)
      .map((t) => ({ kind: "team" as const, key: `${t.code}/${t.slug}`, href: paths.team(lang, t.code, t.slug), t }));
    return [...leagues, ...teams];
  }, [index, query, lang]);

  const close = () => {
    setOpen(false);
    setQuery("");
    button.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      panel.current?.querySelectorAll<HTMLAnchorElement>("a")[active]?.click();
    }
  };

  return (
    <div className="search">
      <button
        ref={button}
        type="button"
        className="search__button"
        aria-label={labels.open}
        aria-expanded={open}
        aria-controls="site-search"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <span className="search__label">{labels.open}</span>
      </button>
      {open && (
        <div ref={panel} id="site-search" className="search__panel" role="dialog" aria-label={labels.open}>
          <input
            ref={input}
            className="search__input"
            type="search"
            value={query}
            placeholder={labels.placeholder}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="site-search-results"
            aria-autocomplete="list"
          />
          {query.trim().length >= 2 && (
            <ul id="site-search-results" className="search__results" role="listbox">
              {results.length === 0 && <li className="search__empty body-s">{index ? labels.empty : "…"}</li>}
              {results.map((r, i) => (
                <li key={r.key} role="option" aria-selected={i === active}>
                  <Link
                    href={r.href}
                    prefetch={false}
                    className="search__result"
                    data-active={i === active || undefined}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => {
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    {r.kind === "league" ? (
                      <>
                        <LeagueLogo code={r.l.code} size="s" />
                        <span className="search__name">{r.l.name}</span>
                        <span className="search__meta body-s">
                          <Flag code={r.l.code} />
                          {r.l.country[lang]}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={r.t.logo ? "crest crest--logo" : "crest"} aria-hidden="true">
                          {r.t.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element -- tiny crests
                            <img src={r.t.logo} alt="" loading="lazy" />
                          ) : (
                            r.t.initials
                          )}
                        </span>
                        <span className="search__name">{lang === "el" && r.t.nameEl ? r.t.nameEl : r.t.name}</span>
                        <span className="search__meta body-s">{r.t.league}</span>
                      </>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
