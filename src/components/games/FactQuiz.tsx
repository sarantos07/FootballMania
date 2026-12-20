"use client";

import { useState } from "react";
import { shuffle } from "@/lib/games/catalog";
import { t, type Lang } from "@/lib/i18n";
import { GameShell } from "./GameBits";
import { QuizRound, type Question } from "./QuizRound";

const ROUND = 30;
const THIS_YEAR = new Date().getFullYear();
// A whole number that is not part of a score (2-1), a decimal or a thousands group (100.000).
const NUMBER = /(?<![\d.,\-–:/])\d{1,4}(?![\d,\-–:/]|\.\d)/g;
const isYear = (n: number, token: string) => token.length === 4 && n >= 1850 && n <= THIS_YEAR;

/** Three wrong answers close to the right one. */
function distractors(n: number, year: boolean): number[] {
  const spread = year ? 10 : n <= 10 ? 4 : Math.max(3, Math.round(n * 0.3));
  const near: number[] = [];
  for (let d = 1; d <= spread; d++) near.push(n - d, n + d);
  const ok = near.filter((x) => x > 0 && (!year || x <= THIS_YEAR));
  return shuffle(ok).slice(0, 3);
}

/** A fact with one number blanked (every occurrence of it), or null if it has none. */
export function blankFact(fact: string): Question | null {
  const tokens = [...fact.matchAll(NUMBER)].map((m) => m[0]);
  if (!tokens.length) return null;
  const years = tokens.filter((tok) => isYear(Number(tok), tok));
  const token = shuffle(years.length ? years : tokens)[0];
  const n = Number(token);
  const wrong = distractors(n, isYear(n, token));
  if (wrong.length < 3) return null;
  const options = [n, ...wrong].sort((a, b) => a - b);
  const parts = fact.split(new RegExp(`(?<![\\d.,\\-–:/])${token}(?![\\d,\\-–:/]|\\.\\d)`));
  return {
    prompt: (
      <p className="game-fact">
        {parts.map((p, i) => (
          <span key={i}>
            {i > 0 && <span className="game-blank">____</span>}
            {p}
          </span>
        ))}
      </p>
    ),
    options: options.map(String),
    answer: options.indexOf(n),
  };
}

function FactRound({ facts, lang, onFinish }: { facts: string[]; lang: Lang; onFinish: (score: number) => void }) {
  // Made once per round, on the client (random), after the player pressed Play.
  const [questions] = useState(() => shuffle(facts).map(blankFact).filter((q): q is Question => !!q).slice(0, ROUND));
  return <QuizRound questions={questions} lang={lang} onFinish={onFinish} />;
}

export function FactQuiz({ facts, lang }: { facts: string[]; lang: Lang }) {
  if (facts.length < ROUND) return <p className="notice body-s">{t(lang).games.noData}</p>;
  return <GameShell id="quiz" lang={lang} play={(finish) => <FactRound facts={facts} lang={lang} onFinish={finish} />} />;
}
