"use client";

import { useState } from "react";
import { Check, Clock, Gamepad2, X } from "lucide-react";
import { GAME_CATALOG } from "@/lib/games";
import type { GameId } from "@/types/game";

interface GameSwitcherModalProps {
  activeGame: GameId;
  onSelectGame: (nextGame: GameId) => Promise<void>;
  onClose: () => void;
}

export function GameSwitcherModal({
  activeGame,
  onSelectGame,
  onClose,
}: GameSwitcherModalProps) {
  const [switchingTo, setSwitchingTo] = useState<GameId | null>(null);

  const handlePick = async (gameId: GameId) => {
    if (gameId === activeGame) {
      onClose();
      return;
    }
    setSwitchingTo(gameId);
    try {
      await onSelectGame(gameId);
      onClose();
    } finally {
      setSwitchingTo(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
      <div className="animate-pop-in max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-[var(--accent-text)]" />
            <div>
              <h2 className="text-base font-black text-[var(--text-primary)]">
                تغيير اللعبة داخل الغرفة
              </h2>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                تبقى الكاميرات واللاعبون متصلين بدون انقطاع
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-xl bg-[var(--bg-control)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Game List */}
        <div className="space-y-2.5 p-4">
          {GAME_CATALOG.map((game) => {
            const isActive = game.id === activeGame;
            const isBusy = switchingTo === game.id;
            return (
              <button
                key={game.id}
                type="button"
                disabled={!game.enabled || switchingTo !== null}
                onClick={() => void handlePick(game.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-right transition ${
                  !game.enabled
                    ? "cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-70"
                    : isActive
                    ? "border-[var(--accent-mid)] bg-[var(--accent-soft-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--accent-border)]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl leading-none">{game.emoji}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-[var(--text-primary)] sm:text-base">
                        {game.name}
                      </span>
                      <span className="rounded-full bg-[var(--bg-surface-solid)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                        {game.shortTag}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {game.description}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {!game.enabled ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-control)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)]">
                      <Clock className="h-3 w-3" />
                      قريباً
                    </span>
                  ) : isActive ? (
                    <span className="bg-theme-gradient inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black text-[var(--accent-fg)]">
                      <Check className="h-3.5 w-3.5" />
                      الحالية
                    </span>
                  ) : (
                    <span className="rounded-xl bg-[var(--bg-control)] px-3 py-1.5 text-xs font-extrabold text-[var(--text-primary)]">
                      {isBusy ? "جاري التبديل..." : "اختيار"}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
