"use client";

import { useState } from "react";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import type { GamePrompt, Player, RoundClaim, VoteDecision } from "@/types/game";

interface ReviewModalProps {
  claim: RoundClaim;
  prompt: GamePrompt | null;
  players: Record<string, Player>;
  myId: string;
  isHost: boolean;
  onVote: (decision: VoteDecision, forceByHost?: boolean) => Promise<void>;
}

export function ReviewModal({
  claim,
  prompt,
  players,
  myId,
  isHost,
  onVote,
}: ReviewModalProps) {
  const [isVoting, setIsVoting] = useState(false);

  const eligibleVoters = Object.values(players).filter(
    (p) => p.id !== claim.playerId
  );
  const isClaimant = myId === claim.playerId;
  const isSoloTest = eligibleVoters.length === 0 && isHost;
  const canNormalVote = (!isClaimant && Boolean(players[myId])) || isSoloTest;
  const myVote = claim.votes[myId];

  const acceptCount = eligibleVoters.filter(
    (p) => claim.votes[p.id] === "accept"
  ).length;
  const rejectCount = eligibleVoters.filter(
    (p) => claim.votes[p.id] === "reject"
  ).length;

  const handleVote = async (decision: VoteDecision, forceByHost = false) => {
    setIsVoting(true);
    try {
      await onVote(decision, forceByHost);
    } finally {
      setIsVoting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:p-5">
      <div className="animate-pop-in w-full max-w-lg overflow-hidden rounded-3xl border border-amber-400/40 bg-slate-900 shadow-2xl shadow-black/70">
        {/* Header */}
        <div className="border-b border-slate-800 bg-gradient-to-l from-amber-500/15 to-emerald-500/10 px-5 py-4 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-black text-slate-950">
            <span>🎯 {claim.playerName} ضغط وصلت!</span>
          </div>
          {prompt && (
            <p className="mt-2 text-base font-extrabold text-white sm:text-lg">
              {prompt.emoji} {prompt.text}
            </p>
          )}
        </div>

        {/* Captured Snapshot */}
        <div className="p-4">
          <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={claim.snapshotDataUrl}
              alt={`لقطة ${claim.playerName}`}
              className="max-h-[42dvh] w-full object-contain"
            />
            <span className="absolute bottom-2 right-2 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-amber-300">
              لقطة لحظة الضغط
            </span>
          </div>

          {/* Live Vote Status */}
          {!isSoloTest && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-950/70 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-3 font-bold">
                <span className="text-emerald-400">مقبول: {acceptCount}</span>
                <span className="text-slate-600">|</span>
                <span className="text-rose-400">مرفوض: {rejectCount}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {eligibleVoters.map((voter) => {
                  const v = claim.votes[voter.id];
                  return (
                    <span
                      key={voter.id}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        v === "accept"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : v === "reject"
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {voter.name}{" "}
                      {v === "accept" ? "✅" : v === "reject" ? "❌" : "⏳"}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Voting Buttons */}
          {canNormalVote ? (
            <div className="mt-4 space-y-2.5">
              <p className="text-center text-xs font-bold text-slate-300">
                {isSoloTest
                  ? "وضع التجربة الفردية: اختر نتيجة اللقطة"
                  : myVote
                  ? "تم تسجيل صوتك! يمكنك تغييره قبل حسم النتيجة:"
                  : "هل الغرض مطابق للأمر؟ صوّت الآن:"}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isVoting}
                  onClick={() => void handleVote("accept")}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-4 text-base font-black transition active:scale-[0.98] disabled:opacity-60 ${
                    myVote === "accept"
                      ? "bg-emerald-400 text-slate-950 ring-4 ring-emerald-400/35"
                      : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>مقبول ✅</span>
                </button>
                <button
                  type="button"
                  disabled={isVoting}
                  onClick={() => void handleVote("reject")}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-4 text-base font-black transition active:scale-[0.98] disabled:opacity-60 ${
                    myVote === "reject"
                      ? "bg-rose-400 text-slate-950 ring-4 ring-rose-400/35"
                      : "bg-rose-500 text-white hover:bg-rose-400"
                  }`}
                >
                  <XCircle className="h-5 w-5" />
                  <span>مرفوض ❌</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
              <p className="text-sm font-bold text-amber-300">
                بانتظار تصويت باقي اللاعبين على لقطتك... ⏳
              </p>
            </div>
          )}

          {/* Host Instant Override (in case a voter is AFK) */}
          {isHost && !isSoloTest && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                  حسم فوري للمضيف:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isVoting}
                    onClick={() => void handleVote("accept", true)}
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    اعتماد فوري ✅
                  </button>
                  <button
                    type="button"
                    disabled={isVoting}
                    onClick={() => void handleVote("reject", true)}
                    className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                  >
                    رفض فوري ❌
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
