"use client";

import { UserPlus } from "lucide-react";
import { MAX_PLAYERS } from "@/lib/constants";
import type { Player } from "@/types/game";
import type { FacingMode } from "@/hooks/useLocalMedia";
import { VideoTile } from "@/components/room/VideoTile";

interface CameraGridProps {
  players: Player[];
  myId: string;
  isHostViewer: boolean;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  connectionStates: Record<string, RTCPeerConnectionState>;
  isCameraOff: boolean;
  facingMode: FacingMode;
  claimantId?: string | null;
  onLocalVideoRef: (el: HTMLVideoElement | null) => void;
  onKickPlayer: (playerId: string) => void;
  onReconnectPeer: (playerId: string) => void;
  onCopyInvite: () => void;
}

export function CameraGrid({
  players,
  myId,
  isHostViewer,
  localStream,
  remoteStreams,
  connectionStates,
  isCameraOff,
  facingMode,
  claimantId,
  onLocalVideoRef,
  onKickPlayer,
  onReconnectPeer,
  onCopyInvite,
}: CameraGridProps) {
  // Always keep local player first for intuitive self-view, then sort others by join order
  const orderedPlayers = [...players].sort((a, b) => {
    if (a.id === myId) return -1;
    if (b.id === myId) return 1;
    return a.joinedAt - b.joinedAt;
  });

  const emptySlotsCount = Math.max(0, MAX_PLAYERS - orderedPlayers.length);

  return (
    <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-2 sm:gap-3">
      {orderedPlayers.map((player) => {
        const isLocal = player.id === myId;
        return (
          <VideoTile
            key={player.id}
            player={player}
            stream={isLocal ? localStream : remoteStreams[player.id] ?? null}
            isLocal={isLocal}
            isHostViewer={isHostViewer}
            isCameraOff={isLocal ? isCameraOff : false}
            facingMode={isLocal ? facingMode : "user"}
            connectionState={connectionStates[player.id]}
            isClaimant={claimantId === player.id}
            onLocalVideoRef={isLocal ? onLocalVideoRef : undefined}
            onKick={onKickPlayer}
            onReconnect={onReconnectPeer}
          />
        );
      })}

      {Array.from({ length: emptySlotsCount }).map((_, idx) => (
        <button
          key={`empty-slot-${idx}`}
          type="button"
          onClick={onCopyInvite}
          className="group flex h-full min-h-[155px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/40 p-3 text-center transition hover:border-amber-400/50 hover:bg-slate-900/70 sm:min-h-[210px]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800/80 text-slate-400 transition group-hover:bg-amber-400/15 group-hover:text-amber-300">
            <UserPlus className="h-5 w-5" />
          </div>
          <p className="text-xs font-bold text-slate-400 group-hover:text-slate-200">
            مقعد متاح
          </p>
          <span className="text-[11px] text-slate-500 group-hover:text-amber-300">
            اضغط لنسخ رابط الدعوة
          </span>
        </button>
      ))}
    </div>
  );
}
