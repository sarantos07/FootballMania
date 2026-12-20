/** The mini-games, in menu order. `max` is the best possible score (shown as "n/max"); none = a count. */
export const GAMES = [
  { id: "quiz", built: true, max: 30 },
  { id: "higher", built: true },
  { id: "crest", built: true, max: 30 },
  { id: "player", built: false, max: 90 },
  { id: "penalty", built: false },
  { id: "juggle", built: false },
  { id: "freekick", built: false, max: 10 },
] as const;

export type GameId = (typeof GAMES)[number]["id"];

export const BUILT_GAMES = GAMES.filter((g) => g.built).map((g) => g.id);

export function isBuiltGame(id: string): id is GameId {
  return (BUILT_GAMES as readonly string[]).includes(id);
}

export function maxScore(id: GameId): number | undefined {
  const game = GAMES.find((g) => g.id === id);
  return game && "max" in game ? game.max : undefined;
}

export function formatScore(id: GameId, n: number): string {
  const max = maxScore(id);
  return max ? `${n}/${max}` : String(n);
}

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
