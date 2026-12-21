"use client";

import { useEffect, useState, type ReactNode } from "react";
import { pick } from "@/lib/games/catalog";
import { play } from "@/lib/games/sound";
import { t, type Lang } from "@/lib/i18n";
import { Quip } from "./GameBits";

export interface Question {
  prompt: ReactNode;
  options: string[];
  answer: number;
}

const REVEAL_MS = 1500;

/** A round of multiple-choice questions: one point per right answer, then finish(score). */
export function QuizRound({ questions, lang, onFinish }: { questions: Question[]; lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [quip, setQuip] = useState<string | null>(null);
  const q = questions[index];

  useEffect(() => {
    if (picked === null) return;
    const timer = setTimeout(() => {
      if (index + 1 >= questions.length) return onFinish(score);
      setIndex(index + 1);
      setPicked(null);
      setQuip(null);
    }, REVEAL_MS);
    return () => clearTimeout(timer);
  }, [picked, index, score, questions.length, onFinish]);

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const right = i === q.answer;
    if (right) setScore((s) => s + 1);
    setQuip(pick(right ? dict.quips.right : dict.quips.wrong));
    play(right ? "right" : "wrong");
  };

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{dict.question(index + 1, questions.length)}</span>
        <span>
          {dict.score}: {score}
        </span>
      </div>
      <div className="game-question">{q.prompt}</div>
      <div className="game-options">
        {q.options.map((o, i) => (
          <button
            key={`${index}-${i}`}
            type="button"
            className="game-btn label-m"
            data-state={picked === null ? undefined : i === q.answer ? "right" : i === picked ? "wrong" : "idle"}
            disabled={picked !== null}
            onClick={() => choose(i)}
          >
            {o}
          </button>
        ))}
      </div>
      <Quip text={quip} />
    </div>
  );
}
