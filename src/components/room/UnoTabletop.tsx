"use client";

import { memo, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Flame,
  RotateCcw,
  RotateCw,
  SkipForward,
  UserPlus,
  X,
} from "lucide-react";
import {
  canPlayUnoCard,
  isWildCard,
  UNO_COLOR_HEX,
  UNO_COLOR_LABELS,
  UNO_COLORS,
} from "@/lib/unoEngine";
import type { FacingMode } from "@/hooks/useLocalMedia";
import type { Player, UnoCard, UnoColor, UnoState } from "@/types/game";
import {
  UnoAnimationsOverlay,
  type TabletopSeatKey,
  type UnoAnimationAnchors,
} from "@/components/room/UnoAnimationsOverlay";
import {
  JibhaCardBack,
  OpponentCardFan,
  UnoCardView,
  UnoDrawPileButton,
} from "@/components/room/UnoCardView";
import { VideoTile } from "@/components/room/VideoTile";

interface TabletopSeatProps {
  player: Player | null;
  stream: MediaStream | null;
  isLocal: boolean;
  isHostViewer: boolean;
  isCameraOff: boolean;
  facingMode: FacingMode;
  connectionState?: RTCPeerConnectionState;
  isCurrentTurn: boolean;
  cardCount: number;
  isUnoSafe: boolean;
  orientation: "horizontal" | "vertical";
  onLocalVideoRef?: (el: HTMLVideoElement | null) => void;
  onKick?: (playerId: string) => void;
  onReconnect?: (playerId: string) => void;
  onCopyInvite: () => void;
}

const TabletopSeat = memo(function TabletopSeatComponent({
  player,
  stream,
  isLocal,
  isHostViewer,
  isCameraOff,
  facingMode,
  connectionState,
  isCurrentTurn,
  cardCount,
  isUnoSafe,
  orientation,
  onLocalVideoRef,
  onKick,
  onReconnect,
  onCopyInvite,
}: TabletopSeatProps) {
  if (!player) {
    return (
      <button
        type="button"
        onClick={onCopyInvite}
        className={`flex items-center justify-center gap-1 rounded-2xl border border-dashed border-[var(--tile-border)] bg-[var(--tile-empty-bg)] p-2 text-center text-[11px] font-bold text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)] ${
          orientation === "horizontal"
            ? "h-full w-36 sm:w-44"
            : "h-full w-full flex-col"
        }`}
      >
        <UserPlus className="h-4 w-4 shrink-0" />
        <span className="truncate">مقعد متاح</span>
      </button>
    );
  }

  return (
    <div
      className={`flex min-h-0 items-center justify-center gap-1.5 ${
        orientation === "horizontal"
          ? "h-full flex-row"
          : "h-full w-full flex-col"
      }`}
    >
      <div
        className={`min-h-0 ${
          orientation === "horizontal"
            ? "h-full w-40 sm:w-52"
            : "w-full flex-1"
        }`}
      >
        <VideoTile
          player={player}
          stream={stream}
          isLocal={isLocal}
          isHostViewer={isHostViewer}
          isCameraOff={isLocal ? isCameraOff : false}
          facingMode={isLocal ? facingMode : "user"}
          connectionState={connectionState}
          isVotedTarget={isCurrentTurn}
          voteBadgeText={
            isCurrentTurn
              ? player.isBot
                ? "🤖 يفكّر..."
                : "⚡ دوره الآن"
              : null
          }
          onLocalVideoRef={isLocal ? onLocalVideoRef : undefined}
          onKick={onKick}
          onReconnect={onReconnect}
        />
      </div>

      {!isLocal && (
        <div className="shrink-0">
          <OpponentCardFan count={cardCount} isUnoSafe={isUnoSafe} />
        </div>
      )}
    </div>
  );
});

interface UnoTabletopProps {
  state: UnoState;
  players: Record<string, Player>;
  myId: string;
  myHand: UnoCard[];
  isHostViewer: boolean;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  connectionStates: Record<string, RTCPeerConnectionState>;
  isCameraOff: boolean;
  facingMode: FacingMode;
  onLocalVideoRef: (el: HTMLVideoElement | null) => void;
  onKickPlayer: (playerId: string) => void;
  onReconnectPeer: (playerId: string) => void;
  onCopyInvite: () => void;
  onPlayCard: (cardId: string, chosenColor?: UnoColor) => Promise<void>;
  onDrawCards: () => Promise<void>;
  onPassAfterDraw: () => Promise<void>;
  onCallUno: () => Promise<void>;
  onCatchUno: () => Promise<void>;
}

export function UnoTabletop({
  state,
  players,
  myId,
  myHand,
  isHostViewer,
  localStream,
  remoteStreams,
  connectionStates,
  isCameraOff,
  facingMode,
  onLocalVideoRef,
  onKickPlayer,
  onReconnectPeer,
  onCopyInvite,
  onPlayCard,
  onDrawCards,
  onPassAfterDraw,
  onCallUno,
  onCatchUno,
}: UnoTabletopProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);

  // DOM anchor refs for GPU flying card overlay (no re-renders, no layout impact)
  const anchorsRef = useRef<UnoAnimationAnchors>({
    arena: null,
    drawPile: null,
    discardPile: null,
    seats: {
      top: null,
      left: null,
      right: null,
      bottom: null,
    },
  });

  const currentTurnPlayerId = state.playerOrder[state.currentTurnIndex] ?? null;
  const currentTurnPlayer = currentTurnPlayerId
    ? players[currentTurnPlayerId] ?? null
    : null;
  const isMyTurn = state.phase === "playing" && currentTurnPlayerId === myId;
  const activeColorHex = UNO_COLOR_HEX[state.activeColor];
  const activeColorLabel = UNO_COLOR_LABELS[state.activeColor];

  // Arrange 4 seats clockwise around the oval table relative to YOU at the Bottom:
  // Bottom (you) -> Left (next) -> Top (facing) -> Right (previous)
  const seats = useMemo(() => {
    const orderedIds =
      state.playerOrder.length > 0
        ? state.playerOrder.filter((id) => Boolean(players[id]))
        : Object.values(players)
            .sort((a, b) => a.joinedAt - b.joinedAt)
            .map((p) => p.id);

    const myIdx = orderedIds.indexOf(myId);
    const rotated =
      myIdx >= 0
        ? [...orderedIds.slice(myIdx), ...orderedIds.slice(0, myIdx)]
        : orderedIds;

    const bottomId = rotated[0] ?? null;
    let leftId: string | null = null;
    let topId: string | null = null;
    let rightId: string | null = null;

    if (rotated.length === 2) {
      topId = rotated[1];
    } else if (rotated.length === 3) {
      leftId = rotated[1];
      topId = rotated[2];
    } else if (rotated.length >= 4) {
      leftId = rotated[1];
      topId = rotated[2];
      rightId = rotated[3];
    }

    return {
      bottom: bottomId ? players[bottomId] ?? null : null,
      left: leftId ? players[leftId] ?? null : null,
      top: topId ? players[topId] ?? null : null,
      right: rightId ? players[rightId] ?? null : null,
    };
  }, [state.playerOrder, players, myId]);

  const seatPositionByPlayerId = useMemo(() => {
    const map: Record<string, TabletopSeatKey> = {};
    if (seats.bottom) map[seats.bottom.id] = "bottom";
    if (seats.top) map[seats.top.id] = "top";
    if (seats.left) map[seats.left.id] = "left";
    if (seats.right) map[seats.right.id] = "right";
    return map;
  }, [seats]);

  const colorPulseKey = state.lastEvent?.colorChanged
    ? state.lastEvent.id
    : state.activeColor;
  const reverseSpinKey = state.lastEvent?.reversed
    ? state.lastEvent.id
    : String(state.direction);
  const pendingDrawPulseKey = state.lastEvent?.stackedDraw
    ? state.lastEvent.id
    : String(state.pendingDraw);

  const playableCardIds = useMemo(() => {
    if (!isMyTurn) return new Set<string>();
    const set = new Set<string>();
    for (const card of myHand) {
      if (
        canPlayUnoCard({
          card,
          discardTop: state.discardTop,
          activeColor: state.activeColor,
          pendingDraw: state.pendingDraw,
          drawnPlayableCardId: state.drawnPlayableCardId,
        })
      ) {
        set.add(card.id);
      }
    }
    return set;
  }, [
    isMyTurn,
    myHand,
    state.discardTop,
    state.activeColor,
    state.pendingDraw,
    state.drawnPlayableCardId,
  ]);

  const canCallUno =
    myHand.length > 0 &&
    myHand.length <= 2 &&
    !state.unoSafePlayerIds.includes(myId);

  const canCatchSomeone =
    Boolean(state.unoVulnerablePlayerId) &&
    state.unoVulnerablePlayerId !== myId;

  const vulnerablePlayerName = state.unoVulnerablePlayerId
    ? players[state.unoVulnerablePlayerId]?.name ?? "اللاعب"
    : "";

  const canDraw = isMyTurn && !state.drawnPlayableCardId;
  const canPass = isMyTurn && Boolean(state.drawnPlayableCardId);

  const handleCardTap = async (card: UnoCard) => {
    if (!isMyTurn || isBusy || !playableCardIds.has(card.id)) return;
    if (isWildCard(card)) {
      setPendingWildCard(card);
      return;
    }
    setIsBusy(true);
    try {
      await onPlayCard(card.id);
    } finally {
      setIsBusy(false);
    }
  };

  const handlePickWildColor = async (color: UnoColor) => {
    if (!pendingWildCard) return;
    const cardId = pendingWildCard.id;
    setPendingWildCard(null);
    setIsBusy(true);
    try {
      await onPlayCard(cardId, color);
    } finally {
      setIsBusy(false);
    }
  };

  const runBusy = async (fn: () => Promise<void>) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await fn();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
      {/* Compact Top Status Strip (shrink-0) */}
      <section className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3 py-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-xl px-2.5 py-0.5 text-xs font-black ${
                isMyTurn
                  ? "bg-theme-gradient text-[var(--accent-fg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
              }`}
            >
              {isMyTurn
                ? "⚡ دورك الآن!"
                : currentTurnPlayer?.isBot
                ? `🤖 ${currentTurnPlayer.name} يفكّر...`
                : `دور: ${currentTurnPlayer?.name ?? "..."}`}
            </span>

            <span
              key={`top-color-${colorPulseKey}`}
              className="animate-uno-color-pulse inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-extrabold text-[var(--text-primary)] transition-colors duration-300"
            >
              <span
                className="h-3 w-3 rounded-full ring-1 ring-white/60 transition-colors duration-300"
                style={{
                  backgroundColor: activeColorHex,
                  boxShadow: `0 0 8px ${activeColorHex}`,
                }}
              />
              <span>اللون: {activeColorLabel}</span>
            </span>

            <span className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
              <span
                key={`top-dir-${reverseSpinKey}`}
                className="animate-uno-dir-spin inline-flex"
              >
                {state.direction === 1 ? (
                  <RotateCw className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                )}
              </span>
              <span className="hidden sm:inline">
                {state.direction === 1 ? "مع العقارب" : "عكس الاتجاه"}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {state.pendingDraw > 0 && (
              <span
                key={`top-draw-${pendingDrawPulseKey}`}
                className="animate-uno-color-pulse inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-0.5 text-xs font-black text-white shadow-md"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>سحب متراكم: +{state.pendingDraw}</span>
              </span>
            )}
            {state.lastActionText && (
              <span className="hidden max-w-[260px] truncate text-[11px] font-bold text-[var(--text-muted)] md:inline">
                {state.lastActionText}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Tabletop Session Arena (flex-1 min-h-0): Top Seat + [Right Seat | Oval Table | Left Seat] + Bottom Seat */}
      <div
        ref={(el) => {
          anchorsRef.current.arena = el;
        }}
        className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden"
      >
        {/* TOP SEAT: Facing Opponent */}
        <div
          ref={(el) => {
            anchorsRef.current.seats.top = el;
          }}
          className="flex h-[22%] min-h-[76px] max-h-[145px] shrink-0 items-center justify-center"
        >
          <TabletopSeat
            player={seats.top}
            stream={seats.top ? remoteStreams[seats.top.id] ?? null : null}
            isLocal={false}
            isHostViewer={isHostViewer}
            isCameraOff={false}
            facingMode="user"
            connectionState={
              seats.top ? connectionStates[seats.top.id] : undefined
            }
            isCurrentTurn={Boolean(
              seats.top && currentTurnPlayerId === seats.top.id
            )}
            cardCount={seats.top ? state.handCounts[seats.top.id] ?? 0 : 0}
            isUnoSafe={Boolean(
              seats.top && state.unoSafePlayerIds.includes(seats.top.id)
            )}
            orientation="horizontal"
            onKick={onKickPlayer}
            onReconnect={onReconnectPeer}
            onCopyInvite={onCopyInvite}
          />
        </div>

        {/* MIDDLE ROW: Right Seat + Central Oval Table + Left Seat (RTL order: Right -> Center -> Left) */}
        <div className="flex min-h-0 flex-1 items-stretch gap-1.5 overflow-hidden sm:gap-2.5">
          {/* RIGHT SEAT (Player 4) */}
          <div
            ref={(el) => {
              anchorsRef.current.seats.right = el;
            }}
            className="flex min-h-0 w-[23%] min-w-[82px] max-w-[168px] shrink-0 flex-col"
          >
            <TabletopSeat
              player={seats.right}
              stream={
                seats.right ? remoteStreams[seats.right.id] ?? null : null
              }
              isLocal={false}
              isHostViewer={isHostViewer}
              isCameraOff={false}
              facingMode="user"
              connectionState={
                seats.right ? connectionStates[seats.right.id] : undefined
              }
              isCurrentTurn={Boolean(
                seats.right && currentTurnPlayerId === seats.right.id
              )}
              cardCount={
                seats.right ? state.handCounts[seats.right.id] ?? 0 : 0
              }
              isUnoSafe={Boolean(
                seats.right && state.unoSafePlayerIds.includes(seats.right.id)
              )}
              orientation="vertical"
              onKick={onKickPlayer}
              onReconnect={onReconnectPeer}
              onCopyInvite={onCopyInvite}
            />
          </div>

          {/* CENTRAL OVAL TABLE */}
          <div
            style={{ borderColor: activeColorHex }}
            className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-[34px] border-2 bg-[var(--bg-surface-solid)] px-2 py-2 shadow-inner transition-colors duration-300 sm:gap-2.5 sm:rounded-[56px] sm:px-4"
          >
            {/* Subtle Inner Oval Felt Ring */}
            <div className="pointer-events-none absolute inset-2 rounded-[28px] border border-[var(--border-subtle)] opacity-75 sm:rounded-[48px]" />

            {/* Prominent Active Color Indicator + Direction Spin + Pending Draw Pulse */}
            <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              <div
                key={`table-color-${colorPulseKey}`}
                className="animate-uno-color-pulse inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-0.5 text-xs font-black shadow-sm transition-colors duration-300"
                style={{
                  borderColor: activeColorHex,
                  backgroundColor: `${activeColorHex}24`,
                  color: "var(--text-primary)",
                }}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full ring-2 ring-white/80 transition-colors duration-300"
                  style={{
                    backgroundColor: activeColorHex,
                    boxShadow: `0 0 10px ${activeColorHex}`,
                  }}
                />
                <span>اللون: {activeColorLabel}</span>
              </div>

              <span
                key={`table-dir-${reverseSpinKey}`}
                title={
                  state.direction === 1
                    ? "مع عقارب الساعة"
                    : "عكس عقارب الساعة"
                }
                className="animate-uno-dir-spin inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--accent-text)]"
              >
                {state.direction === 1 ? (
                  <RotateCw className="h-3.5 w-3.5" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
              </span>

              {state.pendingDraw > 0 && (
                <span
                  key={`table-draw-${pendingDrawPulseKey}`}
                  className="animate-uno-color-pulse inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-black text-white shadow-md"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>+{state.pendingDraw}</span>
                </span>
              )}
            </div>

            {/* Center Piles: Jibha Draw Pile + Active Discard Card with Active-Color Glow Halo */}
            <div className="relative z-10 flex items-center justify-center gap-3 sm:gap-5">
              <div
                ref={(el) => {
                  anchorsRef.current.drawPile = el;
                }}
              >
                <UnoDrawPileButton
                  drawPileCount={state.drawPileCount}
                  pendingDraw={state.pendingDraw}
                  canDraw={canDraw}
                  isBusy={isBusy}
                  onDraw={() => void runBusy(onDrawCards)}
                />
              </div>

              <div
                ref={(el) => {
                  anchorsRef.current.discardPile = el;
                }}
              >
                <div
                  key={`discard-halo-${colorPulseKey}`}
                  className="animate-uno-color-pulse rounded-2xl p-1 transition-all duration-300"
                  style={{
                    border: `2.5px solid ${activeColorHex}`,
                    backgroundColor: "var(--bg-subtle)",
                    boxShadow: `0 0 18px 2px ${activeColorHex}59`,
                  }}
                >
                  {state.discardTop ? (
                    <UnoCardView card={state.discardTop} size="md" />
                  ) : (
                    <JibhaCardBack size="md" />
                  )}
                </div>
              </div>
            </div>

            {/* Quick Action Buttons right on the table */}
            <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5">
              {canCallUno && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onCallUno)}
                  className="bg-theme-gradient flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-black text-[var(--accent-fg)] shadow-md active:scale-95 disabled:opacity-50"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>UNO!</span>
                </button>
              )}

              {canCatchSomeone && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onCatchUno)}
                  className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-black text-white shadow-md hover:bg-rose-500 active:scale-95 disabled:opacity-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>اعتراض على {vulnerablePlayerName} (+2)</span>
                </button>
              )}

              {canPass && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onPassAfterDraw)}
                  className="flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-control)] px-3 py-1.5 text-xs font-extrabold text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] disabled:opacity-50"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>تمرير الدور</span>
                </button>
              )}

              {isMyTurn && state.pendingDraw > 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onDrawCards)}
                  className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-500 active:scale-95 disabled:opacity-50"
                >
                  اسحب +{state.pendingDraw}
                </button>
              )}
            </div>
          </div>

          {/* LEFT SEAT (Player 3) */}
          <div
            ref={(el) => {
              anchorsRef.current.seats.left = el;
            }}
            className="flex min-h-0 w-[23%] min-w-[82px] max-w-[168px] shrink-0 flex-col"
          >
            <TabletopSeat
              player={seats.left}
              stream={seats.left ? remoteStreams[seats.left.id] ?? null : null}
              isLocal={false}
              isHostViewer={isHostViewer}
              isCameraOff={false}
              facingMode="user"
              connectionState={
                seats.left ? connectionStates[seats.left.id] : undefined
              }
              isCurrentTurn={Boolean(
                seats.left && currentTurnPlayerId === seats.left.id
              )}
              cardCount={seats.left ? state.handCounts[seats.left.id] ?? 0 : 0}
              isUnoSafe={Boolean(
                seats.left && state.unoSafePlayerIds.includes(seats.left.id)
              )}
              orientation="vertical"
              onKick={onKickPlayer}
              onReconnect={onReconnectPeer}
              onCopyInvite={onCopyInvite}
            />
          </div>
        </div>

        {/* BOTTOM SEAT: YOUR Live Camera Directly Above Your Hand */}
        <div
          ref={(el) => {
            anchorsRef.current.seats.bottom = el;
          }}
          className="flex h-[20%] min-h-[70px] max-h-[130px] shrink-0 items-center justify-center gap-2"
        >
          <TabletopSeat
            player={seats.bottom}
            stream={localStream}
            isLocal={true}
            isHostViewer={isHostViewer}
            isCameraOff={isCameraOff}
            facingMode={facingMode}
            isCurrentTurn={isMyTurn}
            cardCount={myHand.length}
            isUnoSafe={state.unoSafePlayerIds.includes(myId)}
            orientation="horizontal"
            onLocalVideoRef={onLocalVideoRef}
            onCopyInvite={onCopyInvite}
          />
        </div>

        {/* Decoupled GPU Flying Card & Badge Animation Layer (pointer-events-none, z-40) */}
        <UnoAnimationsOverlay
          lastEvent={state.lastEvent}
          seatPositionByPlayerId={seatPositionByPlayerId}
          anchorsRef={anchorsRef}
        />
      </div>

      {/* YOUR Interactive Private Hand Strip (shrink-0, directly beneath your camera) */}
      <section className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-2.5 py-1.5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-[var(--text-muted)]">
          <span>أوراقك الخاصة ({myHand.length})</span>
          {isMyTurn ? (
            <span
              className={
                state.pendingDraw > 0
                  ? "font-extrabold text-rose-500"
                  : "text-[var(--accent-text)]"
              }
            >
              {state.pendingDraw > 0
                ? playableCardIds.size > 0
                  ? `كدّس بـ +2 أو +4 فقط — أو اسحب +${state.pendingDraw}`
                  : `لا تملك +2 أو +4 — اضغط «اسحب +${state.pendingDraw}»`
                : playableCardIds.size > 0
                ? `${playableCardIds.size} أوراق صالحة للعب`
                : "لا توجد ورقة صالحة — اسحب من الكومة"}
            </span>
          ) : (
            <span>بانتظار دور {currentTurnPlayer?.name ?? "..."}</span>
          )}
        </div>

        <div className="flex items-end gap-1.5 overflow-x-auto pb-1 pt-2 sm:gap-2">
          {myHand.length === 0 ? (
            <p className="w-full py-2.5 text-center text-xs font-bold text-[var(--text-muted)]">
              لا توجد أوراق في يدك
            </p>
          ) : (
            myHand.map((card) => {
              const isPlayable = playableCardIds.has(card.id);
              return (
                <UnoCardView
                  key={card.id}
                  card={card}
                  size="sm"
                  playable={isPlayable}
                  disabled={!isMyTurn || !isPlayable || isBusy}
                  highlighted={state.drawnPlayableCardId === card.id}
                  onClick={() => void handleCardTap(card)}
                />
              );
            })
          )}
        </div>
      </section>

      {/* Wild / Draw4 Color Picker Modal */}
      {pendingWildCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-4">
          <div className="animate-pop-in w-full max-w-xs rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] p-5 text-center shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-black text-[var(--text-primary)]">
                اختر اللون الجديد
              </h3>
              <button
                type="button"
                onClick={() => setPendingWildCard(null)}
                className="rounded-lg bg-[var(--bg-control)] p-1 text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {UNO_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => void handlePickWildColor(color)}
                  style={{ backgroundColor: UNO_COLOR_HEX[color] }}
                  className={`rounded-2xl py-4 text-base font-black shadow-md transition active:scale-95 ${
                    color === "yellow" ? "text-slate-950" : "text-white"
                  }`}
                >
                  {UNO_COLOR_LABELS[color]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
