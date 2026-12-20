"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Columns2,
  Move,
  Radio,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  SunMedium,
  XCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { GamePrompt, Player, RoundClaim, VoteDecision } from "@/types/game";

interface ReviewModalProps {
  claim: RoundClaim;
  prompt: GamePrompt | null;
  players: Record<string, Player>;
  myId: string;
  isHost: boolean;
  claimantLiveStream: MediaStream | null;
  isClaimantLocalFront?: boolean;
  onVote: (decision: VoteDecision, forceByHost?: boolean) => Promise<void>;
  onRequestVar: () => Promise<void>;
}

const ZOOM_LEVELS = [1, 1.75, 2.5, 3.5] as const;

export function ReviewModal({
  claim,
  prompt,
  players,
  myId,
  isHost,
  claimantLiveStream,
  isClaimantLocalFront = false,
  onVote,
  onRequestVar,
}: ReviewModalProps) {
  const [isVoting, setIsVoting] = useState(false);
  const [isVarOpen, setIsVarOpen] = useState(false);
  const [compareWithLive, setCompareWithLive] = useState(false);
  const [zoom, setZoom] = useState<number>(1.75);
  const [enhanceLight, setEnhanceLight] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const liveCompareVideoRef = useRef<HTMLVideoElement | null>(null);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null>(null);

  useEffect(() => {
    const el = liveCompareVideoRef.current;
    if (!el) return;
    if (isVarOpen && compareWithLive && claimantLiveStream) {
      if (el.srcObject !== claimantLiveStream) {
        el.srcObject = claimantLiveStream;
      }
    } else {
      el.srcObject = null;
    }
  }, [isVarOpen, compareWithLive, claimantLiveStream]);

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

  const handleOpenVar = () => {
    setIsVarOpen(true);
    setZoom(1.75);
    setPan({ x: 0, y: 0 });
    void onRequestVar();
  };

  const handleResetVarView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setEnhanceLight(false);
  };

  const handleZoomStep = (delta: number) => {
    setZoom((prev) => {
      const next = Math.min(3.5, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current || zoom <= 1) return;
    const dx = e.clientX - dragOriginRef.current.pointerX;
    const dy = e.clientY - dragOriginRef.current.pointerY;
    const limit = (zoom - 1) * 160;
    const nextX = Math.max(-limit, Math.min(limit, dragOriginRef.current.panX + dx));
    const nextY = Math.max(-limit, Math.min(limit, dragOriginRef.current.panY + dy));
    setPan({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const renderVoteSection = () => (
    <>
      {/* Live Vote Status */}
      {!isSoloTest && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-3 font-bold">
            <span className="text-emerald-500">مقبول: {acceptCount}</span>
            <span className="text-[var(--border-strong)]">|</span>
            <span className="text-rose-500">مرفوض: {rejectCount}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {eligibleVoters.map((voter) => {
              const v = claim.votes[voter.id];
              return (
                <span
                  key={voter.id}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    v === "accept"
                      ? "bg-emerald-500/20 text-emerald-500"
                      : v === "reject"
                      ? "bg-rose-500/20 text-rose-500"
                      : "bg-[var(--bg-control)] text-[var(--text-muted)]"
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
        <div className="mt-3.5 space-y-2">
          <p className="text-center text-xs font-bold text-[var(--text-secondary)]">
            {isSoloTest
              ? "وضع التجربة الفردية: اختر نتيجة اللقطة"
              : myVote
              ? "تم تسجيل صوتك! يمكنك تغييره قبل حسم النتيجة:"
              : "هل الغرض مطابق للأمر؟ صوّت الآن:"}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isVoting}
              onClick={() => void handleVote("accept")}
              className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-black transition active:scale-[0.98] disabled:opacity-60 ${
                myVote === "accept"
                  ? "bg-emerald-500 text-white ring-4 ring-emerald-400/40"
                  : "bg-emerald-500 text-white hover:bg-emerald-400"
              }`}
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>مقبول ✅</span>
            </button>
            <button
              type="button"
              disabled={isVoting}
              onClick={() => void handleVote("reject")}
              className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-black transition active:scale-[0.98] disabled:opacity-60 ${
                myVote === "reject"
                  ? "bg-rose-500 text-white ring-4 ring-rose-400/40"
                  : "bg-rose-500 text-white hover:bg-rose-400"
              }`}
            >
              <XCircle className="h-5 w-5" />
              <span>مرفوض ❌</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-center">
          <p className="text-sm font-bold text-[var(--accent-text)]">
            بانتظار تصويت باقي اللاعبين على لقطتك... ⏳
          </p>
        </div>
      )}

      {/* Host Instant Override */}
      {isHost && !isSoloTest && (
        <div className="mt-3.5 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              حسم فوري للمضيف:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isVoting}
                onClick={() => void handleVote("accept", true)}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-500 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                اعتماد فوري ✅
              </button>
              <button
                type="button"
                disabled={isVoting}
                onClick={() => void handleVote("reject", true)}
                className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-500 hover:bg-rose-500/25 disabled:opacity-50"
              >
                رفض فوري ❌
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs sm:px-5">
      <div
        className={`animate-pop-in max-h-[92dvh] w-full overflow-y-auto rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] shadow-2xl shadow-black/50 transition-all ${
          isVarOpen ? "max-w-2xl" : "max-w-lg"
        }`}
      >
        {/* Header */}
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isVarOpen ? (
                <button
                  type="button"
                  onClick={() => setIsVarOpen(false)}
                  className="flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-2.5 py-1 text-xs font-extrabold text-[var(--text-primary)] hover:bg-[var(--bg-control)]"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>رجوع</span>
                </button>
              ) : null}
              <span className="bg-theme-gradient inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black text-[var(--accent-fg)]">
                <Camera className="h-3.5 w-3.5" />
                <span>{claim.playerName} ضغط جِبْتها!</span>
              </span>
            </div>

            {/* Live Cameras Indicator */}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-500">
              <Radio className="h-3 w-3 animate-pulse" />
              <span>الكاميرات شغالة مباشر</span>
            </span>
          </div>

          {prompt && (
            <p className="mt-2 text-center text-base font-extrabold text-[var(--text-primary)] sm:text-lg">
              {prompt.emoji} {prompt.text}
            </p>
          )}

          {claim.varRequestedBy && (
            <div className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-3 py-1 text-xs font-extrabold text-[var(--accent-text)]">
              <ScanSearch className="h-3.5 w-3.5" />
              <span>مراجعة VAR مفعّلة بطلب من {claim.varRequestedBy}</span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4">
          {!isVarOpen ? (
            /* Standard Review Snapshot View */
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl border-2 border-[var(--border-strong)] bg-slate-950">
                {/* Viewfinder Frame Overlay */}
                <div className="pointer-events-none absolute inset-2 z-10">
                  <span className="absolute right-0 top-0 h-4 w-4 rounded-tr border-r-2 border-t-2 border-[var(--accent-mid)]" />
                  <span className="absolute left-0 top-0 h-4 w-4 rounded-tl border-l-2 border-t-2 border-[var(--accent-mid)]" />
                  <span className="absolute bottom-0 right-0 h-4 w-4 rounded-br border-b-2 border-r-2 border-[var(--accent-mid)]" />
                  <span className="absolute bottom-0 left-0 h-4 w-4 rounded-bl border-b-2 border-l-2 border-[var(--accent-mid)]" />
                </div>

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={claim.snapshotDataUrl}
                  alt={`لقطة ${claim.playerName}`}
                  className="max-h-[40dvh] w-full object-contain"
                />

                <span className="absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                  لقطة ثابتة للتحكيم
                </span>

                {/* VAR Trigger Button right on the snapshot */}
                <button
                  type="button"
                  onClick={handleOpenVar}
                  className="bg-theme-gradient shadow-theme-glow absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black text-[var(--accent-fg)] transition hover:scale-[1.03] active:scale-[0.97]"
                >
                  <ScanSearch className="h-4 w-4" />
                  <span>VAR • فحص مكبّر</span>
                </button>
              </div>

              {renderVoteSection()}
            </div>
          ) : (
            /* Deep VAR Inspection View */
            <div className="space-y-3">
              {/* VAR HUD Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-subtle)] px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="bg-theme-gradient rounded-lg px-2 py-0.5 font-mono text-xs font-black tracking-wider text-[var(--accent-fg)]">
                    VAR
                  </span>
                  <span className="text-xs font-extrabold text-[var(--text-primary)]">
                    وضع التحكيم والتدقيق
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {ZOOM_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setZoom(lvl);
                        if (lvl <= 1) setPan({ x: 0, y: 0 });
                      }}
                      className={`rounded-lg px-2 py-1 font-mono text-[11px] font-black transition ${
                        zoom === lvl
                          ? "bg-theme-gradient text-[var(--accent-fg)]"
                          : "bg-[var(--bg-control)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {lvl}×
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleZoomStep(-0.5)}
                    title="تصغير"
                    className="rounded-lg bg-[var(--bg-control)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZoomStep(0.5)}
                    title="تكبير"
                    className="rounded-lg bg-[var(--bg-control)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareWithLive((prev) => !prev)}
                    title="مقارنة اللقطة الثابتة مع البث المباشر"
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      compareWithLive
                        ? "bg-emerald-500/20 text-emerald-500 ring-1 ring-emerald-500/50"
                        : "bg-[var(--bg-control)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">مقارنة مباشر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnhanceLight((prev) => !prev)}
                    title="تحسين الإضاءة والتباين"
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      enhanceLight
                        ? "bg-[var(--accent-soft-bg)] text-[var(--accent-text)] ring-1 ring-[var(--accent-border)]"
                        : "bg-[var(--bg-control)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <SunMedium className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">إضاءة</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetVarView}
                    title="إعادة ضبط"
                    className="rounded-lg bg-[var(--bg-control)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Zoomable & Pannable VAR Stage (Single or Side-by-Side Live Compare) */}
              <div
                className={
                  compareWithLive
                    ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    : "block"
                }
              >
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className={`relative flex w-full select-none items-center justify-center overflow-hidden rounded-2xl border-2 border-[var(--accent-mid)] bg-slate-950 ${
                    compareWithLive
                      ? "h-[32dvh] min-h-[200px] sm:h-[40dvh]"
                      : "h-[44dvh] min-h-[240px]"
                  } ${
                    zoom > 1
                      ? isDragging
                        ? "cursor-grabbing touch-none"
                        : "cursor-grab touch-none"
                      : ""
                  }`}
                >
                  {/* VAR Crosshair + Viewfinder HUD */}
                  <div className="pointer-events-none absolute inset-3 z-10">
                    <span className="absolute right-0 top-0 h-5 w-5 rounded-tr border-r-[3px] border-t-[3px] border-[var(--accent-mid)]" />
                    <span className="absolute left-0 top-0 h-5 w-5 rounded-tl border-l-[3px] border-t-[3px] border-[var(--accent-mid)]" />
                    <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br border-b-[3px] border-r-[3px] border-[var(--accent-mid)]" />
                    <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl border-b-[3px] border-l-[3px] border-[var(--accent-mid)]" />
                  </div>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={claim.snapshotDataUrl}
                    alt={`مراجعة VAR للقطة ${claim.playerName}`}
                    draggable={false}
                    style={{
                      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                      filter: enhanceLight
                        ? "brightness(1.26) contrast(1.14)"
                        : "none",
                    }}
                    className="max-h-full max-w-full object-contain transition-transform duration-100 will-change-transform"
                  />

                  <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                    <Move className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      {compareWithLive
                        ? "اللقطة الثابتة"
                        : zoom > 1
                        ? "اسحب الصورة للتنقل والتدقيق"
                        : "اختر مستوى تكبير للتدقيق"}
                    </span>
                  </div>

                  <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 rounded-lg bg-slate-950/80 px-2 py-0.5 font-mono text-[11px] font-black text-amber-300">
                    {zoom.toFixed(2).replace(/\.00$/, "")}×
                  </div>
                </div>

                {compareWithLive && (
                  <div className="relative flex h-[32dvh] min-h-[200px] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-emerald-500/60 bg-slate-950 sm:h-[40dvh]">
                    {claimantLiveStream ? (
                      <video
                        ref={liveCompareVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className={`h-full w-full object-cover ${
                          isClaimantLocalFront ? "-scale-x-100" : ""
                        }`}
                      />
                    ) : (
                      <p className="px-4 text-center text-xs font-bold text-slate-400">
                        البث المباشر للاعب غير متاح حالياً
                      </p>
                    )}

                    <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-emerald-400 backdrop-blur-sm">
                      <Radio className="h-3.5 w-3.5 animate-pulse" />
                      <span>كاميرا {claim.playerName} مباشر الآن</span>
                    </div>
                  </div>
                )}
              </div>

              {renderVoteSection()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
