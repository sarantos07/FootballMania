/**
 * Builds the knockout bracket (ties, aggregates, winners) from a competition's
 * matches. Independent of the data source so it can be tested on its own.
 */
import type { KnockoutRound, KnockoutRoundKey, Match, Tie } from "./types";

export const KNOCKOUT_ORDER: KnockoutRoundKey[] = ["R32", "R16", "QF", "SF", "F"];

/** A played or scheduled knockout match. */
export interface KnockoutMatch extends Match {
  round: KnockoutRoundKey;
  finished: boolean;
  /** Shoot-out score (home first), when the match went to penalties. */
  penalties?: [number, number];
}

/** Maps the API's round name to a knockout round; null for league-phase and qualifying rounds. */
export function knockoutRoundOf(apiRound: string | undefined): KnockoutRoundKey | null {
  const r = (apiRound ?? "").toLowerCase().trim();
  if (r === "final") return "F";
  if (r.startsWith("semi")) return "SF";
  if (r.startsWith("quarter")) return "QF";
  if (r === "round of 16" || r.startsWith("eighth")) return "R16";
  // The knockout play-offs (9th–24th). Not the August qualifying "Play-offs".
  if (r === "round of 32" || r.startsWith("knockout")) return "R32";
  return null;
}

function byDate(a: Match, b: Match): number {
  return (a.date + a.kickoff).localeCompare(b.date + b.kickoff);
}

function buildTie(round: KnockoutRoundKey, legs: KnockoutMatch[]): Tie {
  legs.sort(byDate);
  const a = legs[0].home;
  const b = legs[0].away;
  const tie: Tie = { a, b, legs: legs.map(({ date, kickoff, home, away, homeGoals, awayGoals }) => ({ date, kickoff, home, away, homeGoals, awayGoals })) };

  const finished = legs.filter((m) => m.finished && m.homeGoals !== undefined && m.awayGoals !== undefined);
  if (finished.length === 0) return tie;
  let aggA = 0;
  let aggB = 0;
  for (const m of finished) {
    const aIsHome = m.home.slug === a.slug;
    aggA += (aIsHome ? m.homeGoals : m.awayGoals)!;
    aggB += (aIsHome ? m.awayGoals : m.homeGoals)!;
  }
  tie.aggA = aggA;
  tie.aggB = aggB;

  const expectedLegs = round === "F" ? 1 : 2;
  if (finished.length < expectedLegs) return tie;
  if (aggA !== aggB) {
    tie.winner = aggA > aggB ? "a" : "b";
    return tie;
  }
  const last = finished[finished.length - 1];
  if (last.penalties) {
    const aIsHome = last.home.slug === a.slug;
    const pens: [number, number] = aIsHome ? last.penalties : [last.penalties[1], last.penalties[0]];
    tie.penalties = pens;
    if (pens[0] !== pens[1]) tie.winner = pens[0] > pens[1] ? "a" : "b";
  }
  return tie;
}

export function buildKnockout(matches: KnockoutMatch[]): KnockoutRound[] {
  const rounds: KnockoutRound[] = [];
  for (const key of KNOCKOUT_ORDER) {
    const pairs = new Map<string, KnockoutMatch[]>();
    for (const m of matches.filter((x) => x.round === key)) {
      const id = [m.home.slug, m.away.slug].sort().join("|");
      pairs.set(id, [...(pairs.get(id) ?? []), m]);
    }
    if (pairs.size === 0) continue;
    const ties = [...pairs.values()]
      .map((legs) => buildTie(key, legs))
      .sort((x, y) => byDate(x.legs[0], y.legs[0]));
    rounds.push({ key, ties });
  }

  // Order each round so its ties line up with the next round's (bracket view):
  // the ties that fed a later tie come first, in that tie's order.
  for (let i = rounds.length - 2; i >= 0; i--) {
    const later = rounds[i + 1].ties;
    const remaining = [...rounds[i].ties];
    const ordered: Tie[] = [];
    for (const next of later) {
      for (const team of [next.a, next.b]) {
        const at = remaining.findIndex((t) => t.a.slug === team.slug || t.b.slug === team.slug);
        if (at >= 0) ordered.push(...remaining.splice(at, 1));
      }
    }
    rounds[i].ties = [...ordered, ...remaining];
  }
  return rounds;
}
