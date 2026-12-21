"use client";

import { useEffect, useState } from "react";
import { pick, shuffle } from "@/lib/games/catalog";
import type { GameLeague, GameTeam } from "@/lib/games/data";
import { play } from "@/lib/games/sound";
import { t, type Lang } from "@/lib/i18n";
import { GameShell, Quip } from "./GameBits";

type Metric = "points" | "goalsFor" | "won";
const METRICS: Metric[] = ["points", "goalsFor", "won"];

interface Duel {
  league: string;
  metric: Metric;
  more: boolean;
  teams: [GameTeam, GameTeam];
  key: string;
}

/**
 * Two teams of the same competition whose numbers are very close (never equal),
 * preferably neighbours in the table. After 10 right answers the gap is 1-2 only.
 */
function nextDuel(leagues: GameLeague[], streak: number, last?: string): Duel | null {
  let best: Duel | null = null;
  let bestGap = Infinity;
  for (let attempt = 0; attempt < 20; attempt++) {
    const league = pick(leagues);
    const metric = pick(METRICS);
    const max = streak >= 10 ? 2 : metric === "goalsFor" ? 4 : 3;
    const pairs: Array<[GameTeam, GameTeam, number]> = [];
    league.teams.forEach((a, i) =>
      league.teams.slice(i + 1).forEach((b) => {
        const gap = Math.abs(a[metric] - b[metric]);
        if (gap >= 1) pairs.push([a, b, gap]);
      }),
    );
    const close = pairs.filter((p) => p[2] <= max);
    if (close.length) {
      const nearest = Math.min(...close.map(([a, b]) => Math.abs(a.position - b.position)));
      const neighbours = close.filter(([a, b]) => Math.abs(a.position - b.position) <= nearest + 2);
      const [a, b] = pick(neighbours);
      const key = `${league.code}:${a.name}:${b.name}:${metric}`;
      if (key === last && attempt < 19) continue;
      return { league: league.name, metric, more: Math.random() < 0.5, teams: shuffle([a, b]) as [GameTeam, GameTeam], key };
    }
    // No close pair here: remember the closest one as a fallback.
    for (const [a, b, gap] of pairs)
      if (gap < bestGap) {
        bestGap = gap;
        best = { league: league.name, metric, more: Math.random() < 0.5, teams: [a, b], key: `${a.name}:${b.name}` };
      }
  }
  return best;
}

function Crest({ team }: { team: GameTeam }) {
  return team.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- tiny external crest
    <img className="duel__crest" src={team.logo} alt="" />
  ) : (
    <span className="duel__crest duel__crest--initials label-m">{team.initials}</span>
  );
}

function Round({ leagues, lang, onFinish }: { leagues: GameLeague[]; lang: Lang; onFinish: (score: number) => void }) {
  const dict = t(lang).games;
  const [streak, setStreak] = useState(0);
  const [duel, setDuel] = useState(() => nextDuel(leagues, 0));
  const [picked, setPicked] = useState<number | null>(null);
  const [quip, setQuip] = useState<string | null>(null);

  const winner = duel ? (duel.teams[0][duel.metric] > duel.teams[1][duel.metric] === duel.more ? 0 : 1) : 0;

  useEffect(() => {
    if (picked === null) return;
    const right = picked === winner;
    const timer = setTimeout(() => {
      if (!right) return onFinish(streak);
      setDuel(nextDuel(leagues, streak, duel?.key));
      setPicked(null);
      setQuip(null);
    }, right ? 1200 : 1800);
    return () => clearTimeout(timer);
  }, [picked, winner, streak, leagues, duel, onFinish]);

  if (!duel) return <p className="notice body-s">{dict.noData}</p>;
  const [metricText, metricLabel] = dict.metrics[duel.metric];

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const right = i === winner;
    if (right) setStreak((s) => s + 1);
    setQuip(pick(right ? dict.quips.right : dict.quips.wrong));
    play(right ? "right" : "wrong");
  };

  return (
    <div className="card game-panel">
      <div className="game-panel__bar label-m muted">
        <span>{duel.league}</span>
        <span>
          {dict.streak}: {streak}
        </span>
      </div>
      <p className="heading-m game-question">{dict.higherAsk(duel.more, metricText)}</p>
      <div className="duel">
        {duel.teams.map((team, i) => (
          <button
            key={`${duel.key}-${i}`}
            type="button"
            className="duel__team"
            data-state={picked === null ? undefined : i === winner ? "right" : i === picked ? "wrong" : "idle"}
            disabled={picked !== null}
            onClick={() => choose(i)}
          >
            <Crest team={team} />
            <span className="heading-s">{team.name}</span>
            <span className="duel__value label-m">{picked === null ? "?" : `${metricLabel}: ${team[duel.metric]}`}</span>
          </button>
        ))}
      </div>
      <Quip text={quip} />
    </div>
  );
}

export function HigherLower({ leagues, lang }: { leagues: GameLeague[]; lang: Lang }) {
  if (!leagues.length) return <p className="notice body-s">{t(lang).games.noData}</p>;
  return <GameShell id="higher" lang={lang} play={(finish) => <Round leagues={leagues} lang={lang} onFinish={finish} />} />;
}
