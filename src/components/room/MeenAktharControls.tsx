"use client";

import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, Trophy } from "lucide-react";
import type { MeenAktharState, Player } from "@/types/game";

interface MeenAktharBannerProps {
  state: MeenAktharState;
  players: Player[];
  totalRounds: number;
  myId: string;
  isHost: boolean;
  onRevealEarly: () => Promise<void>;
}

export function MeenAktharBanner({
  state,
  players,
  totalRounds,
  myId,
  isHost,
  onRevealEarly,
}: MeenAktharBannerProps) {
  const [isBusy, setIsBusy] = useState(false);

  if (!state.currentQuestion) return null;

  const votedCount = Object.keys(state.votes).length;
  const myTargetId = state.votes[myId];
  const myTargetName = players.find((p) => p.id === myTargetId)?.name;

  const handleReveal = async () => {
    setIsBusy(true);
    try {
      await onRevealEarly();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="relative shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-3 py-2 text-center sm:px-4 sm:py-2.5">
      <div className="pointer-events-none absolute inset-0 bg-[var(--accent-soft-bg)]" />
      <div className="relative">
        <div className="mb-0.5 flex flex-wrap items-center justify-center gap-2 sm:mb-1">
          <span className="bg-theme-gradient rounded-full px-2.5 py-0.5 text-[11px] font-black text-[var(--accent-fg)]">
            👀 مين أكثر • سؤال {state.currentRound}/{totalRounds}
          </span>
          {state.phase === "voting" && (
            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
              صوّت {votedCount} من {players.length}
            </span>
          )}
          {state.phase === "voting" && isHost && votedCount > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleReveal()}
              className="flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)] disabled:opacity-50"
            >
              <Eye className="h-3 w-3" />
              <span>إظهار النتيجة</span>
            </button>
          )}
        </div>

        <h2 className="text-base font-black leading-snug text-[var(--text-primary)] sm:text-xl lg:text-2xl">
          <span className="ml-1.5">{state.currentQuestion.emoji}</span>
          {state.currentQuestion.text}
        </h2>

        {state.phase === "voting" && (
          <p className="mt-0.5 text-[11px] font-bold text-[var(--text-muted)]">
            {myTargetName
              ? `تم تصويتك لـ ${myTargetName} ✓ (يمكنك تغييره قبل انتهاء التصويت)`
              : "اضغط مباشرة على كاميرا اللاعب أو اختر اسمه بالأسفل"}
          </p>
        )}
      </div>
    </section>
  );
}

interface MeenAktharBottomProps {
  state: MeenAktharState;
  players: Player[];
  totalRounds: number;
  myId: string;
  isHost: boolean;
  onVote: (targetId: string) => Promise<void>;
  onNextRound: () => Promise<void>;
}

export function MeenAktharBottom({
  state,
  players,
  totalRounds,
  myId,
  isHost,
  onVote,
  onNextRound,
}: MeenAktharBottomProps) {
  const [isBusy, setIsBusy] = useState(false);

  const handleNext = async () => {
    setIsBusy(true);
    try {
      await onNextRound();
    } finally {
      setIsBusy(false);
    }
  };

  if (state.phase === "voting") {
    const myVote = state.votes[myId];
    return (
      <div className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-2.5">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          {players.map((p) => {
            const selected = myVote === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void onVote(p.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                  selected
                    ? "bg-theme-gradient border-transparent text-[var(--accent-fg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: p.avatarColor }}
                />
                <span className="truncate">{p.name}</span>
                {selected && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (state.phase === "reveal") {
    const winners = players.filter((p) => state.winnerIds.includes(p.id));
    const totalVotes = Math.max(
      1,
      Object.values(state.voteCounts).reduce((a, b) => a + b, 0)
    );
    const isLast = state.currentRound >= totalRounds;

    return (
      <div className="shrink-0 rounded-2xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] p-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-sm font-black text-[var(--accent-text)] sm:text-base">
              <Trophy className="h-4 w-4 shrink-0" />
              <span>
                {winners.length > 0
                  ? `الأكثر تصويتاً: ${winners.map((w) => w.name).join(" و ")} (+1 نقطة)`
                  : "لا توجد أصوات مسجلة"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {players.map((p) => {
                const count = state.voteCounts[p.id] ?? 0;
                const pct = Math.round((count / totalVotes) * 100);
                return (
                  <span
                    key={p.id}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                      state.winnerIds.includes(p.id)
                        ? "bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {p.name}: {count} ({pct}%)
                  </span>
                );
              })}
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleNext()}
              className="bg-theme-gradient flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
            >
              <span>{isLast ? "النتيجة النهائية" : "السؤال التالي"}</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <span className="text-xs font-bold text-[var(--text-muted)]">
              بانتظار المضيف...
            </span>
          )}
        </div>
      </div>
    );
  }

  return null;
}
