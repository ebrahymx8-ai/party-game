"use client";

import { useState } from "react";
import {
  Crown,
  Gamepad2,
  RotateCcw,
  Settings2,
  Trophy,
} from "lucide-react";
import type { Player, UnoState } from "@/types/game";

interface UnoRoundResultOverlayProps {
  state: UnoState;
  players: Player[];
  isHost: boolean;
  onNewRound: () => Promise<void>;
  onOpenGameSwitcher: () => void;
  onReturnToLobby: () => Promise<void>;
}

const RANK_MEDALS = ["🥇", "🥈", "🥉", "4️⃣"];

export function UnoRoundResultOverlay({
  state,
  players,
  isHost,
  onNewRound,
  onOpenGameSwitcher,
  onReturnToLobby,
}: UnoRoundResultOverlayProps) {
  const [isActing, setIsActing] = useState(false);

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.joinedAt - b.joinedAt;
  });

  const runAction = async (fn: () => Promise<void>) => {
    setIsActing(true);
    try {
      await fn();
    } finally {
      setIsActing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
      <div className="animate-pop-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] shadow-2xl">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] p-5 text-center">
          <div className="bg-theme-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--accent-fg)]">
            <Trophy className="h-8 w-8" />
          </div>
          <p className="mt-2 text-xs font-bold text-[var(--accent-text)]">
            🃏 أونو • الجولة {state.roundNumber}
          </p>
          <h2 className="mt-1 text-2xl font-black text-[var(--text-primary)]">
            🏆 الفائز: {state.winnerName ?? "اللاعب"}!
          </h2>
          <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">
            وصل إلى 0 أوراق وحصل على +1 نقطة!
          </p>
        </div>

        <div className="space-y-3 p-5">
          <div className="space-y-2">
            {sorted.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                  p.id === state.winnerId
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span>{RANK_MEDALS[idx] ?? "•"}</span>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <span className="text-sm font-extrabold text-[var(--text-primary)]">
                    {p.name}
                  </span>
                  {p.isHost && (
                    <Crown className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  )}
                </div>
                <span className="rounded-xl bg-[var(--bg-surface-solid)] px-3 py-1 text-sm font-black text-[var(--accent-text)]">
                  {p.score} {p.score === 1 ? "نقطة" : "نقاط"}
                </span>
              </div>
            ))}
          </div>

          {isHost ? (
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={isActing}
                onClick={() => void runAction(onNewRound)}
                className="bg-theme-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <RotateCcw className="h-5 w-5" />
                <span>جولة جديدة</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={onOpenGameSwitcher}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] py-2.5 text-xs font-extrabold text-[var(--accent-text)]"
                >
                  <Gamepad2 className="h-4 w-4" />
                  <span>تغيير اللعبة</span>
                </button>
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => void runAction(onReturnToLobby)}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-control)] py-2.5 text-xs font-bold text-[var(--text-primary)]"
                >
                  <Settings2 className="h-4 w-4" />
                  <span>إعدادات اللوبي</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="rounded-2xl bg-[var(--bg-subtle)] py-3 text-center text-xs font-bold text-[var(--text-muted)]">
              بانتظار المضيف لبدء جولة جديدة أو تغيير اللعبة...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
