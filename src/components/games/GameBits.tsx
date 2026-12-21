"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BODIES, HEADS, toRuns } from "@/components/ballzy/sprite";
import { formatScore, maxScore, pick, type GameId } from "@/lib/games/catalog";
import { readRecords, saveRecord } from "@/lib/games/records";
import { play as playSound, soundOn, startGame, stopGame, subscribeSound, toggleSound } from "@/lib/games/sound";
import { t, type Lang } from "@/lib/i18n";
import { paths } from "@/lib/paths";

/** A still Ballzy (the same pixel art as the mascot), optionally talking. */
export function BallzyMini({ talk = false }: { talk?: boolean }) {
  const runs = [...toRuns(BODIES.stand, 0, 11), ...toRuns(talk ? HEADS.talk : HEADS.normal, 6, 0, true)];
  return (
    <svg className="game-ballzy" viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
      {runs.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  );
}

/** Ballzy with a speech bubble. */
export function Quip({ text }: { text: string | null }) {
  return (
    <div className="game-quip" aria-live="polite">
      <BallzyMini talk={!!text} />
      {text && <p className="game-quip__bubble label-m">{text}</p>}
    </div>
  );
}

const ICON_COLORS: Record<string, string> = { K: "#141414", W: "#f6f2e6", G: "#c6f36b", O: "#ff8a1f" };
const ICONS: Record<GameId, string[]> = {
  quiz: ["..WWWW..", ".WW..WW.", ".....WW.", "....WW..", "...WW...", "...WW...", "........", "...WW..."],
  higher: ["..G.....", ".GGG....", "GGGGG...", "..G..O..", "..G..O..", "...OOOOO", "....OOO.", ".....O.."],
  crest: ["GGGGGGGG", "GWWWWWWG", "GWWOOWWG", "GWOOOOWG", "GWWOOWWG", ".GWWWWG.", "..GWWG..", "...GG..."],
  player: ["OOO..OOO", "OOOOOOOO", "OOOOOOOO", ".OOWWOO.", ".OOWWOO.", ".OOOOOO.", ".OOOOOO.", ".OOOOOO."],
  penalty: ["WWWWWWWW", "W......W", "W......W", "W......W", "W......W", "........", "...WW...", "...WW..."],
  juggle: ["..G..G..", "........", "..WWWW..", ".WKWWKW.", ".WWKKWW.", ".WKWWKW.", "..WWWW..", "........"],
  freekick: ["......WW", ".O.O.OWW", "OOOOOO..", "OOOOOO..", "OOOOOO..", "K.K.K...", "K.K.K...", "........"],
};

export function GameIcon({ id }: { id: GameId }) {
  return (
    <svg className="game-icon" viewBox="-1 -1 10 10" shapeRendering="crispEdges" aria-hidden="true">
      {ICONS[id].flatMap((row, y) =>
        [...row].map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={ICON_COLORS[c]} />)),
      )}
    </svg>
  );
}

/** The saved record, read after hydration (localStorage is browser-only). */
export function RecordText({ id, lang }: { id: GameId; lang: Lang }) {
  const dict = t(lang).games;
  const [record, setRecord] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage exists only after hydration
    setRecord(readRecords()[id] ?? 0);
  }, [id]);
  if (record === null) return <span className="body-s muted">&nbsp;</span>;
  return <span className="body-s muted">{record > 0 ? `${dict.record}: ${formatScore(id, record)}` : dict.noRecord}</span>;
}

/** Sound on/off, remembered in this browser. */
function SoundToggle({ lang }: { lang: Lang }) {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => false);
  return (
    <button type="button" className="game-btn game-sound" aria-label={t(lang).games.sound} aria-pressed={on} onClick={toggleSound}>
      <span aria-hidden="true">{on ? "🎵" : "🔇"}</span>
    </button>
  );
}

/** The end-of-game line: "Score 12/15", "Streak 4", "37 keepy-uppies". */
function resultText(id: GameId, score: number, lang: Lang): string {
  const dict = t(lang).games;
  if (id === "juggle") return dict.juggle.final(score);
  const max = maxScore(id);
  return max ? dict.final(score, max) : dict.finalStreak(score);
}

type Phase = { kind: "intro" } | { kind: "play"; round: number } | { kind: "end"; score: number; isRecord: boolean; quip: string };

/** Intro → play → end, with the record saved at the end. `play` gets a finish callback; each round remounts it. */
export function GameShell({
  id,
  lang,
  play,
}: {
  id: GameId;
  lang: Lang;
  play: (finish: (score: number) => void) => ReactNode;
}) {
  const dict = t(lang).games;
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const start = () => setPhase((p) => ({ kind: "play", round: p.kind === "play" ? p.round + 1 : Date.now() }));
  const finish = (score: number) => {
    playSound("end");
    setPhase({ kind: "end", score, isRecord: saveRecord(id, score), quip: pick(dict.quips.end) });
  };

  // Also cleans up when the player leaves the page in the middle of a game.
  useEffect(() => {
    if (phase.kind !== "play") return;
    startGame();
    return stopGame;
  }, [phase.kind]);

  const panel = phase.kind === "play" ? <div key={phase.round}>{play(finish)}</div> : (
    <div className="card game-panel">
      <div className="game-panel__head">
        <GameIcon id={id} />
        <div>
          <h2 className="heading-m">{dict.list[id].name}</h2>
          <p className="body-s muted" style={{ margin: 0 }}>
            {dict.list[id].text}
          </p>
        </div>
      </div>
      {phase.kind === "end" && (
        <div className="game-end">
          <Quip text={phase.isRecord ? dict.newRecord : phase.quip} />
          <p className="display-l">{resultText(id, phase.score, lang)}</p>
        </div>
      )}
      <div className="game-panel__foot">
        <RecordText key={phase.kind} id={id} lang={lang} />
        <div className="game-panel__actions">
          {phase.kind === "end" && (
            <Link href={paths.games(lang)} className="game-btn label-m">
              ← {dict.back}
            </Link>
          )}
          <button type="button" className="game-btn game-btn--primary label-m" onClick={start}>
            {phase.kind === "end" ? dict.again : dict.play} ▸
          </button>
        </div>
      </div>
    </div>
  );
  return (
    <>
      <SoundToggle lang={lang} />
      {panel}
    </>
  );
}
