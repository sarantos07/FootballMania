"use client";

import { useEffect, useState } from "react";
import { pick, shuffle } from "@/lib/games/catalog";
import type { GamePlayer } from "@/lib/games/players";
import { play } from "@/lib/games/sound";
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
 * Three wrong answers of the same nationality (the first clue tells you nothing),
 * preferably in the same position and close in age. Each differs from the player
 * in age or league, so the four clues together always point to one answer.
 */
function makeQuestion(player: GamePlayer, all: GamePlayer[]): PlayerQuestion | null {
  const myAge = age(player.born);
  const score = (p: GamePlayer) =>
    (p.position === player.position ? 2 : 0) + (Math.abs(age(p.born) - myAge) <= 3 ? 1 : 0) + Math.random() * 0.9;
  const options = all
    .filter((p) => p.nationality === player.nationality && p.name !== player.name && (age(p.born) !== myAge || p.league !== player.league))
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s)
    .map(({ p }) => p)
    .filter((p, i, list) => list.findIndex((x) => x.name === p.name) === i)
    .slice(0, 3);
  return options.length === 3 ? { player, options: shuffle([player, ...options]) } : null;
}

function makeRound(players: GamePlayer[]): PlayerQuestion[] {
  const out: PlayerQuestion[] = [];
  for (const p of shuffle(players)) {
    const q = makeQuestion(p, players);
    if (q) out.push(q);
    if (out.length === ROUND) break;
  }
  return out;
}

function Round({ players, lang, onFinish }: { players: GamePlayer[]; lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const [questions] = useState(() => makeRound(players));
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
    play(right ? "right" : "wrong");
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

// The squads' API allows 10 requests a minute: these retries outlast a used-up minute.
const RETRY_MS = 15_000;
const TRIES = 6;

/** The players, asked for by the browser until there are enough for a full round. */
function usePlayers(lang: Lang) {
  const [players, setPlayers] = useState<GamePlayer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async (left: number) => {
      const list: GamePlayer[] = await fetch(`/api/games/players?lang=${lang}`, { signal: abort.signal })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
      if (abort.signal.aborted) return;
      if (makeRound(list).length === ROUND) setPlayers(list);
      else if (left > 1) timer = setTimeout(() => load(left - 1), RETRY_MS);
      else setFailed(true);
    };
    load(TRIES);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [lang, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { players, failed, retry };
}

export function PlayerQuiz({ lang }: { lang: Lang }) {
  const dict = t(lang).games;
  const { players, failed, retry } = usePlayers(lang);
  if (!players)
    return (
      <div className="card game-panel" aria-live="polite">
        <Quip text={failed ? dict.noData : dict.loading} />
        {failed && (
          <div className="game-panel__actions">
            <button type="button" className="game-btn game-btn--primary label-m" onClick={retry}>
              {dict.retry}
            </button>
          </div>
        )}
      </div>
    );
  return <GameShell id="player" lang={lang} play={(finish) => <Round players={players} lang={lang} onFinish={finish} />} />;
}
