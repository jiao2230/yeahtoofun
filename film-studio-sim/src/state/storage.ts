import type { GameState } from "../engine/types";

const STORAGE_KEY = "yeahtoofun.film-studio-sim.v1";

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !parsed.player ||
      !parsed.market ||
      !Array.isArray(parsed.films) ||
      !Array.isArray(parsed.market.scripts)
    ) {
      return null;
    }
    return parsed as GameState;
  } catch {
    return null;
  }
}

export function saveGame(game: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  } catch {
    // 本地存储不可用或已满：继续运行，只是不能跨刷新保留。
  }
}
