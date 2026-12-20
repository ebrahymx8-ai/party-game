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
    <section className="rounded-2xl border border-slate-800 bg-slate-900/85 p-3.5 backdrop-blur-md sm:p-4">
      <div className="flex flex-col gap-3">
        {/* Invite Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400">رمز الغرفة:</span>
            <span
              dir="ltr"
              className="font-mono text-base font-black tracking-widest text-amber-300"
            >
              {roomCode}
            </span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
              {playerCount}/{MAX_PLAYERS} لاعبين
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCopyInvite}
              className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:bg-slate-700"
            >
              {copiedInvite ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">تم النسخ!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-amber-300" />
                  <span>نسخ الرابط</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onShareInvite}
              title="مشاركة الرابط"
              className="flex items-center gap-1 rounded-xl bg-slate-800 p-1.5 text-slate-200 transition hover:bg-slate-700"
            >
              <Share2 className="h-4 w-4 text-emerald-400" />
            </button>
          </div>
        </div>

        {/* Settings + Start Button */}
        {isHost ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-slate-950/70 p-1">
                {ROUND_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => handleRoundsChange(count)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                      settings.totalRounds === count
                        ? "bg-amber-400 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {count} جولات
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-slate-950/70 p-1">
                <button
                  type="button"
                  onClick={() => handleRejectBehaviorChange("resume")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    settings.onRejectBehavior === "resume"
                      ? "bg-emerald-500/25 text-emerald-300"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  عند الرفض: استئناف
                </button>
                <button
                  type="button"
                  onClick={() => handleRejectBehaviorChange("next_round")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    settings.onRejectBehavior === "next_round"
                      ? "bg-emerald-500/25 text-emerald-300"
                      : "text-slate-400 hover:text-white"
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
              className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-400 to-orange-500 px-6 py-3.5 text-base font-black text-slate-950 shadow-xl shadow-amber-500/20 transition active:scale-[0.98] disabled:opacity-60"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              <span>{isStarting ? "جاري البدء..." : "بدء اللعبة"}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="font-bold text-amber-300">
              بانتظار المضيف لبدء اللعبة...
            </span>
            <span className="text-slate-400">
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
