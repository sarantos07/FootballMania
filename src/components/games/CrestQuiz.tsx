"use client";

import { useState } from "react";
import { shuffle } from "@/lib/games/catalog";
import type { GameLeague, GameTeam } from "@/lib/games/data";
import { t, type Lang } from "@/lib/i18n";
import { GameShell } from "./GameBits";
import { QuizRound, type Question } from "./QuizRound";

const ROUND = 30;
type Crest = GameTeam & { logo: string; league: string };

/** Each club once (it may play in a league and in Europe), only clubs with a crest. */
function crests(leagues: GameLeague[]): Crest[] {
  const seen = new Set<string>();
  const out: Crest[] = [];
  for (const l of leagues)
    for (const team of l.teams) {
      if (!team.logo || seen.has(team.logo) || seen.has(team.name)) continue;
      seen.add(team.logo).add(team.name);
      out.push({ ...team, logo: team.logo, league: l.name });
    }
  return out;
}

function makeRound(all: Crest[], lang: Lang): Question[] {
  return shuffle(all)
    .slice(0, ROUND)
    .map((team) => {
      // Wrong answers from the same competition when possible: harder.
      const same = all.filter((c) => c.league === team.league && c.name !== team.name);
      const pool = same.length >= 3 ? same : all.filter((c) => c.name !== team.name);
      const options = shuffle([team, ...shuffle(pool).slice(0, 3)]).map((c) => c.name);
      return {
        prompt: (
          <div className="game-crest">
            <p className="label-m muted">{t(lang).games.crestAsk}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- external crest, blurred on purpose */}
            <img src={team.logo} alt="" draggable={false} />
          </div>
        ),
        options,
        answer: options.indexOf(team.name),
      };
    });
}

function CrestRound({ all, lang, onFinish }: { all: Crest[]; lang: Lang; onFinish: (score: number) => void }) {
  const [questions] = useState(() => makeRound(all, lang));
  return <QuizRound questions={questions} lang={lang} onFinish={onFinish} />;
}

export function CrestQuiz({ leagues, lang }: { leagues: GameLeague[]; lang: Lang }) {
  const all = crests(leagues);
  if (all.length < ROUND) return <p className="notice body-s">{t(lang).games.noData}</p>;
  return <GameShell id="crest" lang={lang} play={(finish) => <CrestRound all={all} lang={lang} onFinish={finish} />} />;
}
