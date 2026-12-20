const PLAYER_ID_KEY = "party_game_player_id";
const PLAYER_NAME_KEY = "party_game_player_name";

export function getOrCreatePlayerId(): string {
  if (typeof window === "undefined") return "";

  const existing = window.sessionStorage.getItem(PLAYER_ID_KEY);
  if (existing) return existing;

  const newId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 12)
      : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  window.sessionStorage.setItem(PLAYER_ID_KEY, newId);
  return newId;
}

export function getSavedPlayerName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(PLAYER_NAME_KEY) ?? "";
}

export function savePlayerName(name: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PLAYER_NAME_KEY, name.trim());
}
