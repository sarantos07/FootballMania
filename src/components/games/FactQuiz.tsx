"use client";

import { useState } from "react";
import { blankFact } from "@/lib/games/blank";
import { shuffle } from "@/lib/games/catalog";
import { t, type Lang } from "@/lib/i18n";
import { GameShell } from "./GameBits";
import { QuizRound, type Question } from "./QuizRound";

const ROUND = 15;
/** A question from a fact, or null when no number in it makes a fair one. */
function toQuestion(fact: string): Question | null {
  const b = blankFact(fact);
  if (!b) return null;
  return {
    prompt: (
      <p className="game-fact">
        {b.parts.map((p, i) => (
          <span key={i}>
            {i > 0 && <span className="game-blank">____</span>}
            {p}
          </span>
        ))}
      </p>
    ),
    options: b.options.map(String),
    answer: b.answer,
  };
}

function FactRound({ facts, lang, onFinish }: { facts: string[]; lang: Lang; onFinish: (score: number) => void }) {
  // Made once per round, on the client (random), after the player pressed Play.
  const [questions] = useState(() => shuffle(facts).map(toQuestion).filter((q): q is Question => !!q).slice(0, ROUND));
  return <QuizRound questions={questions} lang={lang} onFinish={onFinish} />;
}

export function FactQuiz({ facts, lang }: { facts: string[]; lang: Lang }) {
  if (facts.length < ROUND) return <p className="notice body-s">{t(lang).games.noData}</p>;
  return <GameShell id="quiz" lang={lang} play={(finish) => <FactRound facts={facts} lang={lang} onFinish={finish} />} />;
}
