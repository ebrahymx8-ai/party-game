"use client";

import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  MessageCircle,
  ShieldAlert,
  Vote,
} from "lucide-react";
import type { BaraState, Player } from "@/types/game";

interface BaraBannerProps {
  state: BaraState;
  players: Player[];
  totalRounds: number;
  myId: string;
  isHost: boolean;
  onAdvancePhase: (
    target: "discussion" | "voting" | "outsider_guess"
  ) => Promise<void>;
}

export function BaraBanner({
  state,
  players,
  totalRounds,
  myId,
  isHost,
  onAdvancePhase,
}: BaraBannerProps) {
  const [peekRole, setPeekRole] = useState(false);

  if (!state.topic) return null;

  const isOutsider = state.outsiderId === myId;
  const votedCount = Object.keys(state.votes).length;

  return (
    <section className="relative shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-3 py-2 text-center sm:px-4 sm:py-2.5">
      <div className="pointer-events-none absolute inset-0 bg-[var(--accent-soft-bg)]" />
      <div className="relative space-y-1">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="bg-theme-gradient rounded-full px-2.5 py-0.5 text-[11px] font-black text-[var(--accent-fg)]">
            🕵️ برا السالفة • جولة {state.currentRound}/{totalRounds}
          </span>
          <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
            الفئة: {state.topic.category}
          </span>

          {(state.phase === "discussion" || state.phase === "voting") && (
            <button
              type="button"
              onClick={() => setPeekRole((prev) => !prev)}
              className="flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]"
            >
              {peekRole ? (
                <>
                  <EyeOff className="h-3 w-3" />
                  <span>إخفاء دوري</span>
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" />
                  <span>تذكير بدوري</span>
                </>
              )}
            </button>
          )}
        </div>

        {peekRole && (state.phase === "discussion" || state.phase === "voting") && (
          <div className="rounded-xl bg-[var(--bg-surface-solid)] px-3 py-1.5 text-xs font-black text-[var(--accent-text)]">
            {isOutsider
              ? "🕵️ أنت برا السالفة! حاول تعرف الموضوع من كلامهم"
              : `✅ السالفة هي: ${state.topic.word}`}
          </div>
        )}

        {state.phase === "reveal_roles" && (
          <p className="text-sm font-black text-[var(--text-primary)] sm:text-base">
            اكشف دورك سراً بالأسفل ثم اضغط «جاهز» ({state.readyPlayerIds.length}/
            {players.length})
          </p>
        )}

        {state.phase === "discussion" && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="flex items-center gap-1.5 text-sm font-black text-[var(--text-primary)] sm:text-base">
              <MessageCircle className="h-4 w-4 text-[var(--accent-text)]" />
              <span>وقت النقاش! اسألوا بعض أسئلة تكشف مين برا السالفة</span>
            </p>
            {isHost && (
              <button
                type="button"
                onClick={() => void onAdvancePhase("voting")}
                className="bg-theme-gradient flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-black text-[var(--accent-fg)]"
              >
                <Vote className="h-3.5 w-3.5" />
                <span>ابدأ التصويت</span>
              </button>
            )}
          </div>
        )}

        {state.phase === "voting" && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="text-sm font-black text-[var(--text-primary)] sm:text-base">
              🗳️ صوّت على الشخص اللي تشك إنه «برا السالفة» ({votedCount}/
              {players.length})
            </p>
            {isHost && votedCount > 0 && (
              <button
                type="button"
                onClick={() => void onAdvancePhase("outsider_guess")}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]"
              >
                كشف النتيجة الآن
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

interface BaraBottomProps {
  state: BaraState;
  players: Player[];
  myId: string;
  isHost: boolean;
  onMarkReady: () => Promise<void>;
  onAdvancePhase: (
    target: "discussion" | "voting" | "outsider_guess"
  ) => Promise<void>;
  onVote: (suspectId: string) => Promise<void>;
}

export function BaraBottom({
  state,
  players,
  myId,
  isHost,
  onMarkReady,
  onAdvancePhase,
  onVote,
}: BaraBottomProps) {
  const [revealed, setRevealed] = useState(false);

  if (!state.topic) return null;

  if (state.phase === "reveal_roles") {
    const isOutsider = state.outsiderId === myId;
    const isReady = state.readyPlayerIds.includes(myId);

    return (
      <div className="shrink-0 rounded-2xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] p-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRevealed((prev) => !prev)}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--bg-control)] px-3 py-2 text-xs font-extrabold text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
            >
              {revealed ? (
                <>
                  <EyeOff className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>إخفاء</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>اكشف دورك سراً</span>
                </>
              )}
            </button>

            <div className="text-right">
              {revealed ? (
                isOutsider ? (
                  <p className="text-sm font-black text-rose-500">
                    🕵️ أنت برا السالفة! (الفئة: {state.topic.category})
                  </p>
                ) : (
                  <p className="text-sm font-black text-emerald-500">
                    ✅ داخل السالفة — الموضوع: {state.topic.word}
                  </p>
                )
              ) : (
                <p className="text-xs font-bold text-[var(--text-muted)]">
                  اضغط «اكشف دورك سراً» ثم أخفه قبل النقاش
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isReady}
              onClick={() => {
                setRevealed(false);
                void onMarkReady();
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition sm:flex-none ${
                isReady
                  ? "bg-emerald-500/20 text-emerald-500"
                  : "bg-theme-gradient text-[var(--accent-fg)]"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isReady ? "أنت جاهز ✓" : "جاهز للنقاش"}</span>
            </button>
            {isHost && (
              <button
                type="button"
                onClick={() => void onAdvancePhase("discussion")}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                بدء فوري
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (state.phase === "voting") {
    const myVote = state.votes[myId];
    return (
      <div className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-2.5">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          {players.map((p) => {
            const isSelfBlocked = p.id === myId && players.length > 1;
            const selected = myVote === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isSelfBlocked}
                onClick={() => void onVote(p.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition disabled:opacity-40 sm:text-sm ${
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

  return null;
}

interface BaraOverlayProps {
  state: BaraState;
  players: Record<string, Player>;
  totalRounds: number;
  myId: string;
  isHost: boolean;
  onSubmitGuess: (word: string) => Promise<void>;
  onNextRound: () => Promise<void>;
}

export function BaraOverlay({
  state,
  players,
  totalRounds,
  myId,
  isHost,
  onSubmitGuess,
  onNextRound,
}: BaraOverlayProps) {
  const [isBusy, setIsBusy] = useState(false);

  if (state.phase !== "outsider_guess" && state.phase !== "round_result") {
    return null;
  }

  const outsiderName = state.outsiderId
    ? players[state.outsiderId]?.name ?? "اللاعب"
    : "اللاعب";
  const isOutsider = state.outsiderId === myId;
  const canGuess = isOutsider || isHost;

  const handleGuess = async (word: string) => {
    setIsBusy(true);
    try {
      await onSubmitGuess(word);
    } finally {
      setIsBusy(false);
    }
  };

  const handleNext = async () => {
    setIsBusy(true);
    try {
      await onNextRound();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
      <div className="animate-pop-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] shadow-2xl">
        {state.phase === "outsider_guess" && state.topic && (
          <>
            <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] p-5 text-center">
              <span className="bg-theme-gradient inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black text-[var(--accent-fg)]">
                <HelpCircle className="h-3.5 w-3.5" />
                <span>فرصة الإنقاذ (+2 نقاط)</span>
              </span>
              <h2 className="mt-2.5 text-xl font-black text-[var(--text-primary)]">
                🕵️ برا السالفة هو: {outsiderName}!
              </h2>
              <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">
                الفئة: {state.topic.category} — إذا كشف الموضوع الصحيح ينقذ نفسه!
              </p>
            </div>

            <div className="space-y-3 p-5">
              {canGuess ? (
                <>
                  <p className="text-center text-xs font-bold text-[var(--text-secondary)]">
                    {isOutsider
                      ? "اختر الموضوع الصحيح من الخيارات التالية:"
                      : "يمكنك مساعدة اللاعب أو اختيار تخمينه نيابة عنه:"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {state.topic.options.map((option) => (
                      <button
                        key={option}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleGuess(option)}
                        className="rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-3 text-sm font-black text-[var(--text-primary)] transition hover:border-[var(--accent-mid)] hover:bg-[var(--accent-soft-bg)] hover:text-[var(--accent-text)] disabled:opacity-50"
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-center">
                  <p className="text-sm font-bold text-[var(--accent-text)]">
                    بانتظار {outsiderName} يخمن السالفة من 6 خيارات... ⏳
                  </p>
                </div>
              )}
            </div>
          </>
        )}

        {state.phase === "round_result" && state.summary && (
          <>
            <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] p-5 text-center">
              <p className="text-xs font-bold text-[var(--text-muted)]">
                نتيجة الجولة {state.currentRound} من {totalRounds}
              </p>
              <h2 className="mt-1 text-xl font-black text-[var(--text-primary)]">
                السالفة كانت: «{state.summary.secretWord}»
              </h2>
              <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">
                برا السالفة: {state.summary.outsiderName} •{" "}
                {state.summary.caughtByVote
                  ? "تم كشفه بالتصويت ✅"
                  : "نجا من التصويت (+1) 🕶️"}
              </p>

              <div
                className={`mt-3 rounded-2xl px-3.5 py-2 text-xs font-black ${
                  state.summary.outsiderRescued
                    ? "bg-emerald-500/20 text-emerald-500"
                    : "bg-rose-500/15 text-rose-500"
                }`}
              >
                {state.summary.outsiderRescued
                  ? `🔥 إنقاذ أسطوري! ${state.summary.outsiderName} خمن «${state.summary.outsiderGuessedWord}» صح (+2 نقاط)`
                  : `❌ خمن «${state.summary.outsiderGuessedWord}» — لم ينجح الإنقاذ`}
              </div>
            </div>

            <div className="space-y-3 p-5">
              <div className="space-y-1.5">
                <p className="flex items-center gap-1 text-xs font-bold text-[var(--text-muted)]">
                  <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>النقاط المكتسبة هذه الجولة:</span>
                </p>
                <div className="space-y-1.5">
                  {Object.values(players).map((p) => {
                    const gained = state.summary?.pointsAwarded[p.id] ?? 0;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-bold"
                      >
                        <span className="text-[var(--text-primary)]">
                          {p.name}
                        </span>
                        <div className="flex items-center gap-2">
                          {gained > 0 && (
                            <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-emerald-500">
                              +{gained}
                            </span>
                          )}
                          <span className="font-black text-[var(--accent-text)]">
                            {p.score} نقطة
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {isHost ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleNext()}
                  className="bg-theme-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
                >
                  <span>
                    {state.currentRound >= totalRounds
                      ? "عرض النتيجة النهائية"
                      : "الجولة التالية"}
                  </span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <p className="rounded-xl bg-[var(--bg-subtle)] py-2.5 text-center text-xs font-bold text-[var(--text-muted)]">
                  بانتظار المضيف للجولة التالية...
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
