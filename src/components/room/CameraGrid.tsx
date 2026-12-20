"use client";

import { memo, useMemo } from "react";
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
  flashedPlayerId?: string | null;
  flashNonce?: number;
  voteSelectable?: boolean;
  votedTargetId?: string | null;
  disallowSelfVote?: boolean;
  voteBadges?: Record<string, string>;
  onSelectVote?: (playerId: string) => void;
  onLocalVideoRef: (el: HTMLVideoElement | null) => void;
  onKickPlayer: (playerId: string) => void;
  onReconnectPeer: (playerId: string) => void;
  onCopyInvite: () => void;
}

function CameraGridComponent({
  players,
  myId,
  isHostViewer,
  localStream,
  remoteStreams,
  connectionStates,
  isCameraOff,
  facingMode,
  claimantId,
  flashedPlayerId,
  flashNonce = 0,
  voteSelectable = false,
  votedTargetId = null,
  disallowSelfVote = false,
  voteBadges,
  onSelectVote,
  onLocalVideoRef,
  onKickPlayer,
  onReconnectPeer,
  onCopyInvite,
}: CameraGridProps) {
  const orderedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (a.id === myId) return -1;
      if (b.id === myId) return 1;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, myId]);

  const emptySlotsCount = Math.max(0, MAX_PLAYERS - orderedPlayers.length);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-1.5 overflow-hidden sm:gap-2.5">
      {orderedPlayers.map((player) => {
        const isLocal = player.id === myId;
        const canVoteThisTile =
          voteSelectable && !(disallowSelfVote && isLocal && players.length > 1);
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
            flashNonce={flashedPlayerId === player.id ? flashNonce : 0}
            voteSelectable={canVoteThisTile}
            isVotedTarget={votedTargetId === player.id}
            voteBadgeText={voteBadges?.[player.id] ?? null}
            onSelectVote={canVoteThisTile ? onSelectVote : undefined}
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
          className="group flex h-full min-h-0 w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-2 border-dashed border-[var(--tile-border)] bg-[var(--tile-empty-bg)] p-2 text-center transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--bg-surface-solid)] sm:gap-2 sm:p-3"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-control)] text-[var(--text-muted)] transition-colors group-hover:bg-[var(--accent-soft-bg)] group-hover:text-[var(--accent-text)] sm:h-10 sm:w-10">
            <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <p className="text-xs font-bold text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
            مقعد متاح
          </p>
          <span className="hidden text-[11px] text-[var(--text-muted)] group-hover:text-[var(--accent-text)] sm:inline">
            اضغط لنسخ رابط الدعوة
          </span>
        </button>
      ))}
    </div>
  );
}

export const CameraGrid = memo(CameraGridComponent);
