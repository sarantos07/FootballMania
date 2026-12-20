"use client";

import { useEffect, useState } from "react";
import { pick, shuffle } from "@/lib/games/catalog";
import type { GamePlayer } from "@/lib/games/players";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";

const ROUND = 30;
const REVEAL_MS = 2200;
const pointsFor = (clues: number) => Math.max(1, 4 - clues);

function age(born: string): number {
  const b = new Date(born);
  const now = new Date();
  return now.getFullYear() - b.getFullYear() - (now < new Date(now.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
}

interface PlayerQuestion {
  player: GamePlayer;
  options: GamePlayer[];
}

/**
 * Three wrong answers: one of the same nationality and one in the same position
 * when there are any (harder), one at random. Each differs from the player in at
 * least one clue, so the four clues always point to one answer.
 */
function makeQuestion(player: GamePlayer, all: GamePlayer[]): PlayerQuestion {
  const differs = (p: GamePlayer) =>
    p.name !== player.name &&
    (p.nationality !== player.nationality || p.position !== player.position || age(p.born) !== age(player.born) || p.league !== player.league);
  const chosen: GamePlayer[] = [];
  const take = (pool: GamePlayer[]) => {
    const p = shuffle(pool).find((x) => differs(x) && !chosen.some((c) => c.name === x.name));
    if (p) chosen.push(p);
  };
  take(all.filter((p) => p.nationality === player.nationality));
  take(all.filter((p) => p.position === player.position));
  while (chosen.length < 3) take(all);
  return { player, options: shuffle([player, ...chosen]) };
}

function Round({ players, lang, onFinish }: { players: GamePlayer[]; lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const [questions] = useState(() => shuffle(players).slice(0, ROUND).map((p) => makeQuestion(p, players)));
  const [index, setIndex] = useState(0);
  const [clues, setClues] = useState(1);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [quip, setQuip] = useState<string | null>(null);
  const q = questions[index];
  const answer = q.options.indexOf(q.player);

  useEffect(() => {
    if (picked === null) return;
    const timer = setTimeout(() => {
      if (index + 1 >= questions.length) return onFinish(score);
      setIndex(index + 1);
      setClues(1);
      setPicked(null);
      setQuip(null);
    }, REVEAL_MS);
    return () => clearTimeout(timer);
  }, [picked, index, score, questions.length, onFinish]);

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const right = i === answer;
    if (right) setScore((s) => s + pointsFor(clues));
    setQuip(pick(right ? dict.quips.right : dict.quips.wrong));
  };

  const p = q.player;
  const values = [p.nationality, dict.player.positions[p.position], dict.player.age(age(p.born)), p.league];
  const shown = picked === null ? clues : 4;

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{dict.question(index + 1, questions.length)}</span>
        <span>
          {dict.score}: {score}
        </span>
      </div>
      <p className="heading-m game-question">{dict.player.ask}</p>
      <dl className="game-clues">
        {dict.player.clues.map((label, i) => (
          <div key={label} className="game-clue" data-open={i < shown || undefined}>
            <dt className="label-s muted">{label}</dt>
            <dd className="label-m">{i < shown ? values[i] : "?"}</dd>
          </div>
        ))}
      </dl>
      {picked === null ? (
        <div className="game-panel__bar">
          <span className="body-s muted">{dict.player.worth(pointsFor(clues))}</span>
          {clues < 4 && (
            <button type="button" className="game-btn label-m" onClick={() => setClues((c) => c + 1)}>
              {dict.player.next} ▸
            </button>
          )}
        </div>
      ) : (
        <p className="body-s" style={{ margin: 0 }}>
          <b>{p.name}</b> · {p.club}
        </p>
      )}
      <div className="game-options">
        {q.options.map((o, i) => (
          <button
            key={`${index}-${i}`}
            type="button"
            className="game-btn label-m"
            data-state={picked === null ? undefined : i === answer ? "right" : i === picked ? "wrong" : "idle"}
            disabled={picked !== null}
            onClick={() => choose(i)}
          >
            {o.name}
          </button>
        ))}
      </div>
      <Quip text={quip} />
    </div>
  );
}

export function PlayerQuiz({ players, lang }: { players: GamePlayer[]; lang: Lang }) {
  if (players.length < ROUND * 2) return <p className="notice body-s">{t(lang).games.noData}</p>;
  return <GameShell id="player" lang={lang} play={(finish) => <Round players={players} lang={lang} onFinish={finish} />} />;
}
