"use client";

import { useEffect, useRef, useState } from "react";
import {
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
  onLocalVideoRef?: (el: HTMLVideoElement | null) => void;
  onKick?: (playerId: string) => void;
  onReconnect?: (playerId: string) => void;
}

export function VideoTile({
  player,
  stream,
  isLocal,
  isHostViewer,
  isCameraOff = false,
  facingMode = "user",
  connectionState,
  isClaimant = false,
  onLocalVideoRef,
  onKick,
  onReconnect,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [confirmKick, setConfirmKick] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    if (stream && el.srcObject !== stream) {
      el.srcObject = stream;
    } else if (!stream) {
      el.srcObject = null;
    }
  }, [stream]);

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
    Boolean(stream) &&
    !isCameraOff &&
    (stream?.getVideoTracks().some((t) => t.readyState === "live") ?? false);

  const isFailed =
    !isLocal &&
    (connectionState === "failed" || connectionState === "disconnected");

  const isConnecting =
    !isLocal &&
    !hasLiveVideo &&
    !isFailed &&
    (connectionState === undefined ||
      connectionState === "new" ||
      connectionState === "connecting");

  const canKick = isHostViewer && !isLocal && !player.isHost && Boolean(onKick);

  return (
    <div
      className={`relative flex h-full min-h-[155px] w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-900/90 transition-all sm:min-h-[210px] ${
        isClaimant
          ? "border-amber-400 ring-4 ring-amber-400/35"
          : "border-slate-800"
      }`}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full object-cover transition-opacity duration-200 ${
          shouldMirror ? "-scale-x-100" : ""
        } ${hasLiveVideo ? "opacity-100" : "opacity-0"}`}
      />

      {/* Placeholder when video is off or connecting */}
      {!hasLiveVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/95 p-3 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-black text-slate-950 shadow-lg sm:h-14 sm:w-14"
            style={{ backgroundColor: player.avatarColor }}
          >
            {player.name.slice(0, 1)}
          </div>
          {isLocal && isCameraOff ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-400">
              <VideoOff className="h-3.5 w-3.5" />
              الكاميرا مغلقة
            </span>
          ) : isConnecting ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
              جاري ربط البث...
            </span>
          ) : isFailed ? (
            <div className="flex flex-col items-center gap-1.5">
              <span className="flex items-center gap-1 text-xs font-semibold text-rose-300">
                <WifiOff className="h-3.5 w-3.5" />
                انقطع الاتصال
              </span>
              {onReconnect && (
                <button
                  type="button"
                  onClick={() => onReconnect(player.id)}
                  className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-slate-700"
                >
                  <RefreshCw className="h-3 w-3" />
                  إعادة الربط
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-400">
              بانتظار الكاميرا
            </span>
          )}
        </div>
      )}

      {/* Top Gradient Overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/75 to-transparent" />

      {/* Top Right: Name + Host Badge */}
      <div className="absolute right-2 top-2 flex max-w-[66%] items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 backdrop-blur-sm">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: player.avatarColor }}
        />
        <span className="truncate text-xs font-bold text-white sm:text-sm">
          {player.name}
          {isLocal ? " (أنت)" : ""}
        </span>
        {player.isHost && (
          <Crown
            className="h-3.5 w-3.5 shrink-0 text-amber-400"
            aria-label="المضيف"
          />
        )}
      </div>

      {/* Top Left: Score Pill */}
      <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-slate-950/80 px-2.5 py-1 text-xs font-black text-amber-300 backdrop-blur-sm">
        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
        <span>{player.score}</span>
      </div>

      {/* Bottom Left: Host Kick Button (2-step confirm) */}
      {canKick && (
        <div className="absolute bottom-2 left-2">
          {confirmKick ? (
            <button
              type="button"
              onClick={() => {
                setConfirmKick(false);
                onKick?.(player.id);
              }}
              className="flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-lg transition hover:bg-rose-500"
            >
              <UserX className="h-3.5 w-3.5" />
              <span>تأكيد الطرد؟</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmKick(true)}
              title="طرد اللاعب"
              className="flex items-center gap-1 rounded-xl bg-slate-950/75 px-2 py-1.5 text-[11px] font-bold text-rose-300 backdrop-blur-sm transition hover:bg-rose-600 hover:text-white"
            >
              <UserX className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">طرد</span>
            </button>
          )}
        </div>
      )}

      {/* Claimant Badge */}
      {isClaimant && (
        <div className="absolute bottom-2 right-2 rounded-xl bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950 shadow-lg">
          ضغط وصلت! 🎯
        </div>
      )}
    </div>
  );
}
