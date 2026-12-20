"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Crown,
  Gamepad2,
  RotateCcw,
  Settings2,
  Trophy,
} from "lucide-react";
import { getGameMeta } from "@/lib/games";
import type { GameId, LastRoundOutcome, Player } from "@/types/game";

interface LeaderboardOverlayProps {
  mode: "round_result" | "finished";
  activeGame: GameId;
  players: Player[];
  currentRound: number;
  totalRounds: number;
  lastOutcome: LastRoundOutcome | null;
  isHost: boolean;
  onNextRound: () => Promise<void>;
  onRematch: () => Promise<void>;
  onReturnToLobby: () => Promise<void>;
  onOpenGameSwitcher: () => void;
}

const RANK_MEDALS = ["🥇", "🥈", "🥉", "4️⃣"];

export function LeaderboardOverlay({
  mode,
  activeGame,
  players,
  currentRound,
  totalRounds,
  lastOutcome,
  isHost,
  onNextRound,
  onRematch,
  onReturnToLobby,
  onOpenGameSwitcher,
}: LeaderboardOverlayProps) {
  const [isActing, setIsActing] = useState(false);
  const gameMeta = getGameMeta(activeGame);

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.joinedAt - b.joinedAt;
  });

  const topScore = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === topScore && topScore > 0);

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
      <div className="animate-pop-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-2xl">
        {/* Top Banner */}
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] p-5 text-center">
          {mode === "finished" ? (
            <div className="space-y-2">
              <div className="bg-theme-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--accent-fg)]">
                <Trophy className="h-8 w-8" />
              </div>
              <p className="text-xs font-bold text-[var(--accent-text)]">
                {gameMeta.emoji} {gameMeta.name} • انتهت جميع الجولات (
                {totalRounds}/{totalRounds})
              </p>
              <h2 className="text-2xl font-black text-[var(--text-primary)]">
                {winners.length === 1
                  ? `🏆 الفائز: ${winners[0].name}`
                  : winners.length > 1
                  ? `🤝 تعادل بين: ${winners.map((w) => w.name).join(" و ")}`
                  : "انتهت اللعبة!"}
              </h2>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--text-muted)]">
                نتيجة الجولة {currentRound} من {totalRounds}
              </p>
              {lastOutcome?.reason === "accepted" && lastOutcome.winnerName ? (
                <>
                  <h2 className="text-xl font-black text-emerald-500">
                    🎉 نقطة لصالح {lastOutcome.winnerName}! (+1)
                  </h2>
                  {lastOutcome.snapshotDataUrl && (
                    <div className="mx-auto mt-2 w-44 overflow-hidden rounded-xl border-2 border-[var(--accent-border)] bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={lastOutcome.snapshotDataUrl}
                        alt={lastOutcome.winnerName}
                        className="h-24 w-full object-cover"
                      />
                    </div>
                  )}
                </>
              ) : lastOutcome?.reason === "rejected_skip" ? (
                <h2 className="text-lg font-black text-rose-500">
                  تم رفض اللقطة — بدون نقاط لهذه الجولة
                </h2>
              ) : (
                <h2 className="text-lg font-black text-[var(--text-primary)]">
                  تم تخطي الجولة — بدون نقاط
                </h2>
              )}
            </div>
          )}
        </div>

        {/* Leaderboard List */}
        <div className="space-y-2.5 p-5">
          <h3 className="text-xs font-bold text-[var(--text-muted)]">
            لوحة الصدارة
          </h3>
          <div className="space-y-2">
            {sorted.map((player, index) => (
              <div
                key={player.id}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                  index === 0 && player.score > 0
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{RANK_MEDALS[index] ?? "•"}</span>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: player.avatarColor }}
                  />
                  <span className="text-sm font-extrabold text-[var(--text-primary)]">
                    {player.name}
                  </span>
                  {player.isHost && (
                    <Crown className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  )}
                </div>
                <span className="rounded-xl bg-[var(--bg-surface-solid)] px-3 py-1 text-sm font-black text-[var(--accent-text)]">
                  {player.score} {player.score === 1 ? "نقطة" : "نقاط"}
                </span>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="pt-3">
            {mode === "round_result" ? (
              isHost ? (
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => void runAction(onNextRound)}
                  className="bg-theme-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
                >
                  <span>الجولة التالية</span>
                  <ArrowLeft className="h-5 w-5" />
                </button>
              ) : (
                <p className="rounded-2xl bg-[var(--bg-subtle)] py-3 text-center text-sm font-bold text-[var(--text-muted)]">
                  بانتظار المضيف لبدء الجولة التالية...
                </p>
              )
            ) : isHost ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => void runAction(onRematch)}
                  className="bg-theme-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
                >
                  <RotateCcw className="h-5 w-5" />
                  <span>جولة جديدة بنفس اللاعبين</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={onOpenGameSwitcher}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] py-2.5 text-xs font-extrabold text-[var(--accent-text)] transition disabled:opacity-60"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    <span>تغيير اللعبة</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => void runAction(onReturnToLobby)}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-control)] py-2.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)] disabled:opacity-60"
                  >
                    <Settings2 className="h-4 w-4" />
                    <span>العودة للوبي</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl bg-[var(--bg-subtle)] py-3 text-center text-sm font-bold text-[var(--text-muted)]">
                بانتظار المضيف لبدء جولة جديدة أو تغيير اللعبة...
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
