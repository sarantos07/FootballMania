"use client";

import { useState } from "react";
import type { LeagueCode } from "@/lib/data/types";
import { t, type Lang } from "@/lib/i18n";

/** "Ballzy's analysis" on a team profile: written by Gemini only when asked. */
export function BallzyAnalysis({ code, slug, lang }: { code: LeagueCode; slug: string; lang: Lang }) {
  const dict = t(lang).ai;
  const [state, setState] = useState<{ status: "idle" | "loading" } | { status: "done" | "error"; text: string }>({ status: "idle" });

  async function write() {
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/ballzy/analysis?${new URLSearchParams({ code, slug, lang })}`);
      const json = (await res.json()) as { text?: string; error?: string };
      setState(json.text ? { status: "done", text: json.text } : { status: "error", text: json.error === "limit" ? dict.limit : dict.unavailable });
    } catch {
      setState({ status: "error", text: dict.unavailable });
    }
  }

  return (
    <section className="card panel bento__full analysis">
      <h2 className="heading-s">{dict.analysisTitle}</h2>
      {state.status === "done" ? (
        <p className="analysis__text">{state.text}</p>
      ) : state.status === "loading" ? (
        <p className="body-s muted" role="status">
          {dict.analysisWriting}
        </p>
      ) : (
        <div className="analysis__row">
          {state.status === "error" && <p className="body-s muted">{state.text}</p>}
          <button type="button" className="ballzy__more" onClick={() => void write()}>
            {dict.analysisButton}
          </button>
        </div>
      )}
    </section>
  );
}
