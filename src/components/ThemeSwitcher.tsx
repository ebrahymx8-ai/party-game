"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Moon, Palette, Sun } from "lucide-react";
import {
  applyMode,
  applyTheme,
  DEFAULT_MODE,
  DEFAULT_THEME,
  getStoredMode,
  getStoredTheme,
  subscribeThemeChanges,
  THEME_OPTIONS,
} from "@/lib/theme";

interface ThemeSwitcherProps {
  variant?: "full" | "compact";
  className?: string;
}

export function ThemeSwitcher({
  variant = "full",
  className = "",
}: ThemeSwitcherProps) {
  const theme = useSyncExternalStore(
    subscribeThemeChanges,
    getStoredTheme,
    () => DEFAULT_THEME
  );
  const mode = useSyncExternalStore(
    subscribeThemeChanges,
    getStoredMode,
    () => DEFAULT_MODE
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const toggleMode = () => {
    applyMode(mode === "dark" ? "light" : "dark");
  };

  const activeThemeOption =
    THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];

  if (variant === "compact") {
    return (
      <div className={`relative flex items-center gap-1.5 ${className}`} ref={popoverRef}>
        {/* Quick Dark / Light Toggle */}
        <button
          type="button"
          onClick={toggleMode}
          title={mode === "dark" ? "تبديل للوضع الفاتح" : "تبديل للوضع الداكن"}
          aria-label={mode === "dark" ? "تبديل للوضع الفاتح" : "تبديل للوضع الداكن"}
          className="flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-control)] p-2 text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)]"
        >
          {mode === "dark" ? (
            <Sun className="h-4 w-4 text-[var(--accent-text)]" />
          ) : (
            <Moon className="h-4 w-4 text-[var(--accent-text)]" />
          )}
        </button>

        {/* Theme Picker Button */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          title="اختيار الثيم"
          aria-expanded={menuOpen}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-control)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)]"
        >
          <span
            className="h-3 w-3 rounded-full ring-1 ring-black/20"
            style={{
              backgroundImage: `linear-gradient(135deg, ${activeThemeOption.swatchFrom}, ${activeThemeOption.swatchTo})`,
            }}
          />
          <Palette className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="hidden sm:inline">{activeThemeOption.label}</span>
        </button>

        {menuOpen && (
          <div className="animate-pop-in absolute left-0 top-12 z-50 w-52 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] p-3 shadow-2xl">
            <p className="mb-2 text-[11px] font-bold text-[var(--text-muted)]">
              اختر ثيم اللعبة
            </p>
            <div className="space-y-1.5">
              {THEME_OPTIONS.map((opt) => {
                const isSelected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      applyTheme(opt.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      isSelected
                        ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                        : "border-transparent bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-subtle)]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{
                          backgroundImage: `linear-gradient(135deg, ${opt.swatchFrom}, ${opt.swatchTo})`,
                        }}
                      />
                      <span>{opt.label}</span>
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyMode("dark")}
                  className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition ${
                    mode === "dark"
                      ? "bg-theme-gradient text-[var(--accent-fg)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>داكن</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyMode("light")}
                  className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition ${
                    mode === "light"
                      ? "bg-theme-gradient text-[var(--accent-fg)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>فاتح</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 backdrop-blur-md ${className}`}
    >
      {/* 3 Theme Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="ml-1 flex items-center gap-1 text-xs font-bold text-[var(--text-muted)]">
          <Palette className="h-3.5 w-3.5" />
          <span>الثيم:</span>
        </span>
        {THEME_OPTIONS.map((opt) => {
          const isSelected = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => applyTheme(opt.id)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                isSelected
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)] shadow-sm"
                  : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${opt.swatchFrom}, ${opt.swatchTo})`,
                }}
              />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dark / Light Switch */}
      <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
        <button
          type="button"
          onClick={() => applyMode("dark")}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
            mode === "dark"
              ? "bg-theme-gradient text-[var(--accent-fg)] shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
          <span>داكن</span>
        </button>
        <button
          type="button"
          onClick={() => applyMode("light")}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
            mode === "light"
              ? "bg-theme-gradient text-[var(--accent-fg)] shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          <span>فاتح</span>
        </button>
      </div>
    </div>
  );
}
