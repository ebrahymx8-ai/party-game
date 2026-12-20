"use client";

import { useState } from "react";
import { Check, Copy, Play, Share2 } from "lucide-react";
import { MAX_PLAYERS, ROUND_OPTIONS } from "@/lib/constants";
import type { RejectBehavior, RoomSettings } from "@/types/game";

interface LobbyControlsProps {
  roomCode: string;
  playerCount: number;
  settings: RoomSettings;
  isHost: boolean;
  copiedInvite: boolean;
  onCopyInvite: () => void;
  onShareInvite: () => void;
  onUpdateSettings: (next: RoomSettings) => Promise<void>;
  onStartGame: () => Promise<void>;
}

export function LobbyControls({
  roomCode,
  playerCount,
  settings,
  isHost,
  copiedInvite,
  onCopyInvite,
  onShareInvite,
  onUpdateSettings,
  onStartGame,
}: LobbyControlsProps) {
  const [isStarting, setIsStarting] = useState(false);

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

  return (
    <section className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 backdrop-blur-md sm:p-3">
      <div className="flex flex-col gap-2 sm:gap-2.5">
        {/* Invite Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 sm:px-3 sm:py-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[var(--text-muted)]">
              رمز الغرفة:
            </span>
            <span
              dir="ltr"
              className="font-mono text-base font-black tracking-widest text-[var(--accent-text)]"
            >
              {roomCode}
            </span>
            <span className="rounded-full bg-[var(--bg-control)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
              {playerCount}/{MAX_PLAYERS} لاعبين
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCopyInvite}
              className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-control)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)]"
            >
              {copiedInvite ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-500">تم النسخ!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>نسخ الرابط</span>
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                {ROUND_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => handleRoundsChange(count)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                      settings.totalRounds === count
                        ? "bg-theme-gradient text-[var(--accent-fg)] shadow-sm"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {count} جولات
                  </button>
                ))}
              </div>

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
            </div>

            <button
              type="button"
              disabled={isStarting}
              onClick={() => void handleStart()}
              className="bg-theme-gradient shadow-theme-glow flex shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60 sm:px-6 sm:py-3 sm:text-base"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>{isStarting ? "جاري البدء..." : "بدء اللعبة"}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-bold text-[var(--accent-text)]">
              بانتظار المضيف لبدء اللعبة...
            </span>
            <span className="text-[var(--text-muted)]">
              {settings.totalRounds} جولات • عند الرفض:{" "}
              {settings.onRejectBehavior === "resume"
                ? "تستأنف الجولة"
                : "أمر جديد"}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
