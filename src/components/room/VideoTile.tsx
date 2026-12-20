"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  Bot,
  Camera,
  Check,
  Crown,
  Loader2,
  RefreshCw,
  Star,
  UserX,
  VideoOff,
  WifiOff,
} from "lucide-react";
import type { Player } from "@/types/game";
import type { FacingMode } from "@/hooks/useLocalMedia";

interface VideoTileProps {
  player: Player;
  stream: MediaStream | null;
  isLocal: boolean;
  isHostViewer: boolean;
  isCameraOff?: boolean;
  facingMode?: FacingMode;
  connectionState?: RTCPeerConnectionState;
  isClaimant?: boolean;
  flashNonce?: number;
  voteSelectable?: boolean;
  isVotedTarget?: boolean;
  voteBadgeText?: string | null;
  onSelectVote?: (playerId: string) => void;
  onLocalVideoRef?: (el: HTMLVideoElement | null) => void;
  onKick?: (playerId: string) => void;
  onReconnect?: (playerId: string) => void;
}

function VideoTileComponent({
  player,
  stream,
  isLocal,
  isHostViewer,
  isCameraOff = false,
  facingMode = "user",
  connectionState,
  isClaimant = false,
  flashNonce = 0,
  voteSelectable = false,
  isVotedTarget = false,
  voteBadgeText = null,
  onSelectVote,
  onLocalVideoRef,
  onKick,
  onReconnect,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [confirmKick, setConfirmKick] = useState(false);

  const isBot = Boolean(player.isBot);

  // Only update srcObject when the MediaStream reference itself changes (never for bots)
  useEffect(() => {
    if (isBot) return;
    const el = videoRef.current;
    if (!el) return;

    if (stream && el.srcObject !== stream) {
      el.srcObject = stream;
    } else if (!stream && el.srcObject !== null) {
      el.srcObject = null;
    }
  }, [stream, isBot]);

  useEffect(() => {
    if (!isLocal || !onLocalVideoRef) return;
    onLocalVideoRef(videoRef.current);
    return () => onLocalVideoRef(null);
  }, [isLocal, onLocalVideoRef]);

  useEffect(() => {
    if (!confirmKick) return;
    const timer = setTimeout(() => setConfirmKick(false), 3500);
    return () => clearTimeout(timer);
  }, [confirmKick]);

  const shouldMirror = isLocal && facingMode === "user";
  const hasLiveVideo =
    !isBot &&
    Boolean(stream) &&
    !isCameraOff &&
    (stream?.getVideoTracks().some((t) => t.readyState === "live") ?? false);

  const isFailed =
    !isBot &&
    !isLocal &&
    (connectionState === "failed" || connectionState === "disconnected");

  const isConnecting =
    !isBot &&
    !isLocal &&
    !hasLiveVideo &&
    !isFailed &&
    (connectionState === undefined ||
      connectionState === "new" ||
      connectionState === "connecting");

  const canKick =
    isHostViewer && !isLocal && !player.isHost && Boolean(onKick) && !voteSelectable;

  const isHighlighted = isClaimant || isVotedTarget;

  return (
    <div
      role={voteSelectable ? "button" : undefined}
      tabIndex={voteSelectable ? 0 : undefined}
      onClick={
        voteSelectable && onSelectVote
          ? () => onSelectVote(player.id)
          : undefined
      }
      onKeyDown={
        voteSelectable && onSelectVote
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectVote(player.id);
              }
            }
          : undefined
      }
      className={`relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-2xl border-2 bg-[var(--tile-bg)] transition-colors ${
        isHighlighted
          ? "border-[var(--accent-mid)] ring-2 ring-[var(--accent-mid)]"
          : voteSelectable
          ? "cursor-pointer border-[var(--tile-border)] hover:border-[var(--accent-border)]"
          : "border-[var(--tile-border)]"
      }`}
    >
      {/* Always-live Video Element for human players only (bots never use WebRTC/video) */}
      {!isBot && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`absolute inset-0 h-full w-full object-cover ${
            shouldMirror ? "-scale-x-100" : ""
          } ${hasLiveVideo ? "opacity-100" : "opacity-0"}`}
        />
      )}

      {/* Camera Shutter Flash Effect on Snapshot Capture */}
      {flashNonce > 0 && (
        <div
          key={`flash-${flashNonce}`}
          className="animate-shutter-flash pointer-events-none absolute inset-0 z-20 bg-white"
        />
      )}

      {/* Claimant Viewfinder Corners Highlight */}
      {isClaimant && (
        <div className="pointer-events-none absolute inset-2 z-10">
          <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-lg border-r-[3px] border-t-[3px] border-[var(--accent-mid)]" />
          <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-lg border-l-[3px] border-t-[3px] border-[var(--accent-mid)]" />
          <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-lg border-b-[3px] border-r-[3px] border-[var(--accent-mid)]" />
          <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl-lg border-b-[3px] border-l-[3px] border-[var(--accent-mid)]" />
        </div>
      )}

      {/* Placeholder for Bot Seat OR when human video is off/connecting */}
      {!hasLiveVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[var(--tile-bg)] p-2 text-center sm:gap-2 sm:p-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-black text-slate-950 sm:h-12 sm:w-12 sm:text-xl"
            style={{ backgroundColor: player.avatarColor }}
          >
            {isBot ? (
              <Bot className="h-5 w-5 text-slate-950 sm:h-6 sm:w-6" />
            ) : (
              player.name.slice(0, 1)
            )}
          </div>
          {isBot ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft-bg)] px-2 py-0.5 text-[10px] font-black text-[var(--accent-text)]">
              {isVotedTarget ? "يفكّر..." : "BOT ذكي"}
            </span>
          ) : isLocal && isCameraOff ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
              <VideoOff className="h-3.5 w-3.5" />
              الكاميرا مغلقة
            </span>
          ) : isConnecting ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-text)]" />
              جاري ربط البث...
            </span>
          ) : isFailed ? (
            <div className="flex flex-col items-center gap-1.5">
              <span className="flex items-center gap-1 text-xs font-semibold text-rose-500">
                <WifiOff className="h-3.5 w-3.5" />
                انقطع الاتصال
              </span>
              {onReconnect && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReconnect(player.id);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-[var(--bg-control)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-text)] hover:bg-[var(--bg-control-hover)]"
                >
                  <RefreshCw className="h-3 w-3" />
                  إعادة الربط
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs font-medium text-[var(--text-muted)]">
              بانتظار الكاميرا
            </span>
          )}
        </div>
      )}

      {/* Lightweight Top Scrim (no backdrop-blur for smooth Safari/iPadOS FPS) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-slate-950/75 to-transparent" />

      {/* Top Right: Name + BOT/Host Badge */}
      <div className="absolute right-2 top-2 z-10 flex max-w-[66%] items-center gap-1.5 rounded-full bg-slate-950/85 px-2.5 py-1 text-white">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: player.avatarColor }}
        />
        <span className="truncate text-xs font-bold sm:text-sm">
          {player.name}
          {isLocal ? " (أنت)" : ""}
        </span>
        {isBot && (
          <span className="shrink-0 rounded bg-sky-500/25 px-1 py-0.5 font-mono text-[9px] font-black text-sky-300">
            BOT
          </span>
        )}
        {player.isHost && (
          <Crown
            className="h-3.5 w-3.5 shrink-0 text-amber-400"
            aria-label="المضيف"
          />
        )}
      </div>

      {/* Top Left: Score Pill */}
      <div className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-full bg-slate-950/85 px-2.5 py-1 text-xs font-black text-amber-300">
        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
        <span>{player.score}</span>
      </div>

      {/* Bottom Left: Host Kick Button (2-step confirm) */}
      {canKick && (
        <div className="absolute bottom-2 left-2 z-10">
          {confirmKick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmKick(false);
                onKick?.(player.id);
              }}
              className="flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-rose-500"
            >
              <UserX className="h-3.5 w-3.5" />
              <span>تأكيد الطرد؟</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmKick(true);
              }}
              title="طرد اللاعب"
              className="flex items-center gap-1 rounded-xl bg-slate-950/80 px-2 py-1.5 text-[11px] font-bold text-rose-300 transition hover:bg-rose-600 hover:text-white"
            >
              <UserX className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">طرد</span>
            </button>
          )}
        </div>
      )}

      {/* Interactive Vote CTA Overlay during Meen Akthar / Bara Voting */}
      {voteSelectable && (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex items-center justify-center">
          <span
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-black ${
              isVotedTarget
                ? "bg-theme-gradient text-[var(--accent-fg)]"
                : "bg-slate-950/85 text-white"
            }`}
          >
            {isVotedTarget ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>تم اختياره ✓</span>
              </>
            ) : (
              <span>اضغط للتصويت</span>
            )}
          </span>
        </div>
      )}

      {/* Vote Count / Result Pill */}
      {!voteSelectable && voteBadgeText && (
        <div className="bg-theme-gradient absolute bottom-2 right-2 z-10 rounded-xl px-2.5 py-1 text-xs font-black text-[var(--accent-fg)]">
          {voteBadgeText}
        </div>
      )}

      {/* Claimant Snapshot Badge */}
      {isClaimant && (
        <div className="bg-theme-gradient absolute bottom-2 right-2 z-10 flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-black text-[var(--accent-fg)]">
          <Camera className="h-3.5 w-3.5" />
          <span>تم التقاط اللقطة</span>
        </div>
      )}
    </div>
  );
}

export const VideoTile = memo(VideoTileComponent);
