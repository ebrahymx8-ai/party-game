"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Gamepad2,
  Play,
  Share2,
  UserMinus,
} from "lucide-react";
import { MAX_PLAYERS, ROUND_OPTIONS } from "@/lib/constants";
import { getGameMeta } from "@/lib/games";
import type {
  GameId,
  JackarooMode,
  RejectBehavior,
  RoomSettings,
} from "@/types/game";

interface LobbyControlsProps {
  roomCode: string;
  activeGame: GameId;
  playerCount: number;
  botCount: number;
  settings: RoomSettings;
  isHost: boolean;
  copiedInvite: boolean;
  onCopyInvite: () => void;
  onShareInvite: () => void;
  onUpdateSettings: (next: RoomSettings) => Promise<void>;
  onOpenGameSwitcher: () => void;
  onAddBot: () => Promise<void>;
  onRemoveBot: () => Promise<void>;
  onStartGame: () => Promise<void>;
}

export function LobbyControls({
  roomCode,
  activeGame,
  playerCount,
  botCount,
  settings,
  isHost,
  copiedInvite,
  onCopyInvite,
  onShareInvite,
  onUpdateSettings,
  onOpenGameSwitcher,
  onAddBot,
  onRemoveBot,
  onStartGame,
}: LobbyControlsProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [isUpdatingBot, setIsUpdatingBot] = useState(false);
  const gameMeta = getGameMeta(activeGame);

  const handleBotAction = async (fn: () => Promise<void>) => {
    setIsUpdatingBot(true);
    try {
      await fn();
    } finally {
      setIsUpdatingBot(false);
    }
  };

  const handleStart = async () => {
    setIsStarting(true);
    try {
      await onStartGame();
    } finally {
      setIsStarting(false);
    }
  };

  const handleRoundsChange = (totalRounds: number) => {
    if (!isHost) return;
    void onUpdateSettings({ ...settings, totalRounds });
  };

  const handleRejectBehaviorChange = (onRejectBehavior: RejectBehavior) => {
    if (!isHost) return;
    void onUpdateSettings({ ...settings, onRejectBehavior });
  };

  const jackarooMode: JackarooMode = settings.jackarooMode ?? "teams";
  const jackarooIncludeJokers = settings.jackarooIncludeJokers ?? true;

  const handleJackarooModeChange = (mode: JackarooMode) => {
    if (!isHost) return;
    void onUpdateSettings({ ...settings, jackarooMode: mode });
  };

  const handleJackarooJokersChange = (include: boolean) => {
    if (!isHost) return;
    void onUpdateSettings({ ...settings, jackarooIncludeJokers: include });
  };

  return (
    <section className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-2.5 sm:p-3">
      <div className="flex flex-col gap-2 sm:gap-2.5">
        {/* Invite + Active Game Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 sm:px-3 sm:py-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[var(--accent-soft-bg)] px-2 py-0.5 text-xs font-black text-[var(--accent-text)]">
              {gameMeta.emoji} {gameMeta.name}
            </span>
            <span
              dir="ltr"
              className="font-mono text-sm font-black tracking-widest text-[var(--text-primary)]"
            >
              {roomCode}
            </span>
            <span className="rounded-full bg-[var(--bg-control)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
              {playerCount}/{MAX_PLAYERS} لاعبين
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {isHost && (
              <button
                type="button"
                onClick={onOpenGameSwitcher}
                className="flex items-center gap-1 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--accent-text)] transition hover:opacity-90"
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>تغيير اللعبة</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCopyInvite}
              className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-control)] px-2.5 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)]"
            >
              {copiedInvite ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-500">تم النسخ!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span className="hidden sm:inline">نسخ الرابط</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onShareInvite}
              title="مشاركة الرابط"
              className="flex items-center gap-1 rounded-xl bg-[var(--bg-control)] p-1.5 text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)]"
            >
              <Share2 className="h-4 w-4 text-[var(--accent-text)]" />
            </button>
          </div>
        </div>

        {/* Settings + Start Button */}
        {isHost ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {activeGame === "uno" || activeGame === "jackaroo" ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeGame === "jackaroo" && (
                    <>
                      <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                        <button
                          type="button"
                          onClick={() => handleJackarooModeChange("teams")}
                          className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                            jackarooMode === "teams"
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          فرق 2×2
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJackarooModeChange("solo")}
                          className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                            jackarooMode === "solo"
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          فردي
                        </button>
                      </div>

                      <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                        <button
                          type="button"
                          onClick={() => handleJackarooJokersChange(true)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                            jackarooIncludeJokers
                              ? "bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          مع الجوكر
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJackarooJokersChange(false)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                            !jackarooIncludeJokers
                              ? "bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          بدون جوكر
                        </button>
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isUpdatingBot || playerCount >= MAX_PLAYERS}
                    onClick={() => void handleBotAction(onAddBot)}
                    className="flex items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] px-3 py-1.5 text-xs font-extrabold text-[var(--accent-text)] transition hover:opacity-90 disabled:opacity-45"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>إضافة بوت</span>
                  </button>
                  {botCount > 0 && (
                    <button
                      type="button"
                      disabled={isUpdatingBot}
                      onClick={() => void handleBotAction(onRemoveBot)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3 py-1.5 text-xs font-extrabold text-rose-500 transition hover:bg-rose-500/20 disabled:opacity-45"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      <span>إزالة بوت ({botCount})</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                  {ROUND_OPTIONS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => handleRoundsChange(count)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                        settings.totalRounds === count
                          ? "bg-theme-gradient text-[var(--accent-fg)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {count} جولات
                    </button>
                  ))}
                </div>
              )}

              {activeGame === "jibha" && (
                <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                  <button
                    type="button"
                    onClick={() => handleRejectBehaviorChange("resume")}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      settings.onRejectBehavior === "resume"
                        ? "bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    عند الرفض: استئناف
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectBehaviorChange("next_round")}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      settings.onRejectBehavior === "next_round"
                        ? "bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    عند الرفض: أمر جديد
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isStarting}
              onClick={() => void handleStart()}
              className="bg-theme-gradient flex shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60 sm:px-6 sm:py-3 sm:text-base"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {isStarting ? "جاري البدء..." : `بدء ${gameMeta.name}`}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-bold text-[var(--accent-text)]">
              بانتظار المضيف لبدء {gameMeta.name}...
            </span>
            <span className="text-[var(--text-muted)]">
              {activeGame === "uno"
                ? "7 أوراق • تكديس +2 و +4 فقط"
                : activeGame === "jackaroo"
                ? `${jackarooMode === "teams" ? "فرق 2×2" : "فردي"} • ${
                    jackarooIncludeJokers ? "مع الجوكر" : "بدون جوكر"
                  }`
                : `${settings.totalRounds} جولات`}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
