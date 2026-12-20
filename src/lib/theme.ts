export type ThemeName = "default" | "boys" | "girls";
export type ThemeMode = "dark" | "light";

export const THEME_STORAGE_KEY = "jeebha_theme";
export const MODE_STORAGE_KEY = "jeebha_mode";

export const DEFAULT_THEME: ThemeName = "default";
export const DEFAULT_MODE: ThemeMode = "dark";

export const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeName;
  label: string;
  emoji: string;
  swatchFrom: string;
  swatchTo: string;
}> = [
  {
    id: "default",
    label: "جِيبها",
    emoji: "🟠",
    swatchFrom: "#facc15",
    swatchTo: "#f97316",
  },
  {
    id: "boys",
    label: "أولاد",
    emoji: "🔵",
    swatchFrom: "#38bdf8",
    swatchTo: "#2563eb",
  },
  {
    id: "girls",
    label: "بنات",
    emoji: "🟣",
    swatchFrom: "#ff5ec4",
    swatchTo: "#a855f7",
  },
];

const THEME_CHANGE_EVENT = "jeebha-theme-change";

export function isValidTheme(value: string | null): value is ThemeName {
  return value === "default" || value === "boys" || value === "girls";
}

export function isValidMode(value: string | null): value is ThemeMode {
  return value === "dark" || value === "light";
}

export function getStoredTheme(): ThemeName {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const attr = document.documentElement.dataset.theme ?? null;
  if (isValidTheme(attr)) return attr;
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return isValidTheme(saved) ? saved : DEFAULT_THEME;
}

export function getStoredMode(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_MODE;
  const attr = document.documentElement.dataset.mode ?? null;
  if (isValidMode(attr)) return attr;
  const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
  return isValidMode(saved) ? saved : DEFAULT_MODE;
}

export function applyTheme(theme: ThemeName): void {
  if (typeof window === "undefined") return;
  document.documentElement.dataset.theme = theme;
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function applyMode(mode: ThemeMode): void {
  if (typeof window === "undefined") return;
  document.documentElement.dataset.mode = mode;
  window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function subscribeThemeChanges(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

/**
 * Synchronous inline script injected in <head> before first paint
 * so saved theme and light/dark mode apply with zero flash (FOUC).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var m=localStorage.getItem("${MODE_STORAGE_KEY}");var r=document.documentElement;r.dataset.theme=(t==="default"||t==="boys"||t==="girls")?t:"${DEFAULT_THEME}";r.dataset.mode=(m==="dark"||m==="light")?m:"${DEFAULT_MODE}";}catch(e){}})();`;
