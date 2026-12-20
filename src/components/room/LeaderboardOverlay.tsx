"use client";

import { useState } from "react";
import { ArrowLeft, Crown, RotateCcw, Settings2, Trophy } from "lucide-react";
import type { LastRoundOutcome, Player } from "@/types/game";

interface LeaderboardOverlayProps {
  mode: "round_result" | "finished";
  players: Player[];
  currentRound: number;
  totalRounds: number;
  lastOutcome: LastRoundOutcome | null;
  isHost: boolean;
  onNextRound: () => Promise<void>;
  onRematch: () => Promise<void>;
  onReturnToLobby: () => Promise<void>;
}

const RANK_MEDALS = ["🥇", "🥈", "🥉", "4️⃣"];

export function LeaderboardOverlay({
  mode,
  players,
  currentRound,
  totalRounds,
  lastOutcome,
  isHost,
  onNextRound,
  onRematch,
  onReturnToLobby,
}: LeaderboardOverlayProps) {
  const [isActing, setIsActing] = useState(false);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:p-5">
      <div className="animate-pop-in w-full max-w-md overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/70">
        {/* Top Banner */}
        <div className="border-b border-slate-800 bg-gradient-to-l from-amber-500/20 via-slate-900 to-emerald-500/15 p-5 text-center">
          {mode === "finished" ? (
            <div className="space-y-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
                <Trophy className="h-8 w-8" />
              </div>
              <p className="text-xs font-bold text-amber-300">
                انتهت جميع الجولات ({totalRounds} / {totalRounds})
              </p>
              <h2 className="text-2xl font-black text-white">
                {winners.length === 1
                  ? `🏆 الفائز: ${winners[0].name}`
                  : winners.length > 1
                  ? `🤝 تعادل بين: ${winners.map((w) => w.name).join(" و ")}`
                  : "انتهت اللعبة!"}
              </h2>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-400">
                نتيجة الجولة {currentRound} من {totalRounds}
              </p>
              {lastOutcome?.reason === "accepted" && lastOutcome.winnerName ? (
                <>
                  <h2 className="text-xl font-black text-emerald-300">
                    🎉 نقطة لصالح {lastOutcome.winnerName}! (+1)
                  </h2>
                  {lastOutcome.snapshotDataUrl && (
                    <div className="mx-auto mt-2 w-40 overflow-hidden rounded-xl border border-emerald-400/40 bg-black">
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
                <h2 className="text-lg font-black text-rose-300">
                  تم رفض اللقطة — بدون نقاط لهذه الجولة
                </h2>
              ) : (
                <h2 className="text-lg font-black text-slate-200">
                  تم تخطي الجولة — بدون نقاط
                </h2>
              )}
            </div>
          )}
        </div>

        {/* Leaderboard List */}
        <div className="space-y-2.5 p-5">
          <h3 className="text-xs font-bold text-slate-400">لوحة الصدارة</h3>
          <div className="space-y-2">
            {sorted.map((player, index) => (
              <div
                key={player.id}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                  index === 0 && player.score > 0
                    ? "border-amber-400/50 bg-amber-400/10"
                    : "border-slate-800 bg-slate-950/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{RANK_MEDALS[index] ?? "•"}</span>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: player.avatarColor }}
                  />
                  <span className="text-sm font-extrabold text-white">
                    {player.name}
                  </span>
                  {player.isHost && (
                    <Crown className="h-3.5 w-3.5 text-amber-400" />
                  )}
                </div>
                <span className="rounded-xl bg-slate-900 px-3 py-1 text-sm font-black text-amber-300">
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
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-400 to-orange-500 py-3.5 text-base font-black text-slate-950 shadow-lg transition active:scale-[0.98] disabled:opacity-60"
                >
                  <span>الجولة التالية</span>
                  <ArrowLeft className="h-5 w-5" />
                </button>
              ) : (
                <p className="rounded-2xl bg-slate-950/70 py-3 text-center text-sm font-bold text-slate-400">
                  بانتظار المضيف لبدء الجولة التالية...
                </p>
              )
            ) : isHost ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => void runAction(onRematch)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-400 to-teal-500 py-4 text-base font-black text-slate-950 shadow-xl shadow-emerald-500/20 transition active:scale-[0.98] disabled:opacity-60"
                >
                  <RotateCcw className="h-5 w-5" />
                  <span>جولة جديدة بنفس اللاعبين</span>
                </button>
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => void runAction(onReturnToLobby)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/70 py-3 text-sm font-bold text-slate-200 transition hover:bg-slate-800 disabled:opacity-60"
                >
                  <Settings2 className="h-4 w-4" />
                  <span>العودة للوبي لتغيير الإعدادات</span>
                </button>
              </div>
            ) : (
              <p className="rounded-2xl bg-slate-950/70 py-3 text-center text-sm font-bold text-slate-400">
                بانتظار المضيف لبدء جولة جديدة...
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
