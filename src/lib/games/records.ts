import type { GameId } from "./catalog";

/** Best score per game, in this browser only (localStorage). */
const KEY = "fm-games";

export type Records = Partial<Record<GameId, number>>;

export function readRecords(): Records {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

/** Saves the score if it beats the record; true when it is a new record. */
export function saveRecord(id: GameId, score: number): boolean {
  const records = readRecords();
  if (score <= 0 || score <= (records[id] ?? 0)) return false;
  records[id] = score;
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    return false; // storage full or blocked: the game still works
  }
  return true;
}
