"use client";

import { memo, useCallback, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Crown,
  Flame,
  Gamepad2,
  Play,
  RotateCcw,
  Settings2,
  SkipForward,
  Trophy,
  Users,
} from "lucide-react";
import {
  getCardRankLabel,
  getLegalMovesForCard,
  SEAT_COLOR_HEX,
  SEAT_COLOR_LABELS,
  SEAT_COLORS,
  type JackarooMove,
} from "@/lib/jackarooEngine";
import type { FacingMode } from "@/hooks/useLocalMedia";
import type {
  JackarooCard,
  JackarooState,
  Player,
} from "@/types/game";
import { JackarooAnimationsOverlay } from "@/components/room/JackarooAnimationsOverlay";
import { JackarooBoard } from "@/components/room/JackarooBoard";
import { JackarooCardView } from "@/components/room/JackarooCardView";
import type {
  TabletopSeatKey,
  UnoAnimationAnchors,
} from "@/components/room/UnoAnimationsOverlay";
import { OpponentCardFan } from "@/components/room/UnoCardView";
import { VideoTile } from "@/components/room/VideoTile";

interface JackarooSeatProps {
  player: Player | null;
  seatIndex: number;
  stream: MediaStream | null;
  isLocal: boolean;
  isPartner: boolean;
  isHostViewer: boolean;
  isCameraOff: boolean;
  facingMode: FacingMode;
  connectionState?: RTCPeerConnectionState;
  isCurrentTurn: boolean;
  cardCount: number;
  orientation: "horizontal" | "vertical";
  onLocalVideoRef?: (el: HTMLVideoElement | null) => void;
  onKick?: (playerId: string) => void;
  onReconnect?: (playerId: string) => void;
}

const JackarooSeat = memo(function JackarooSeatComponent({
  player,
  seatIndex,
  stream,
  isLocal,
  isPartner,
  isHostViewer,
  isCameraOff,
  facingMode,
  connectionState,
  isCurrentTurn,
  cardCount,
  orientation,
  onLocalVideoRef,
  onKick,
  onReconnect,
}: JackarooSeatProps) {
  if (!player) return null;
  const seatColor = SEAT_COLORS[seatIndex % 4];
  const colorHex = SEAT_COLOR_HEX[seatColor];

  return (
    <div
      className={`flex min-h-0 items-center justify-center gap-1.5 ${
        orientation === "horizontal"
          ? "h-full flex-row"
          : "h-full w-full flex-col"
      }`}
    >
      <div
        className={`relative min-h-0 ${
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
              : isPartner
              ? "🤝 شريكك"
              : null
          }
          onLocalVideoRef={isLocal ? onLocalVideoRef : undefined}
          onKick={onKick}
          onReconnect={onReconnect}
        />
        {/* Seat Color Indicator Dot */}
        <span
          title={`لون الخرز: ${SEAT_COLOR_LABELS[seatColor]}`}
          style={{ backgroundColor: colorHex }}
          className="pointer-events-none absolute bottom-2 left-2 z-20 h-3.5 w-3.5 rounded-full border-2 border-white shadow"
        />
      </div>

      {!isLocal && (
        <div className="shrink-0">
          <OpponentCardFan count={cardCount} />
        </div>
      )}
    </div>
  );
});

interface JackarooTabletopProps {
  state: JackarooState;
  players: Record<string, Player>;
  myId: string;
  myHand: JackarooCard[];
  isHostViewer: boolean;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  connectionStates: Record<string, RTCPeerConnectionState>;
  isCameraOff: boolean;
  facingMode: FacingMode;
  onLocalVideoRef: (el: HTMLVideoElement | null) => void;
  onKickPlayer: (playerId: string) => void;
  onReconnectPeer: (playerId: string) => void;
  onExchangeCard: (cardId: string) => Promise<void>;
  onPlayMove: (cardId: string, move: JackarooMove) => Promise<void>;
  onBurnCard: (cardId: string) => Promise<void>;
}

const SPLIT7_OPTIONS: Array<[number, number]> = [
  [7, 0],
  [1, 6],
  [2, 5],
  [3, 4],
  [4, 3],
  [5, 2],
  [6, 1],
];

export function JackarooTabletop({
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
  onExchangeCard,
  onPlayMove,
  onBurnCard,
}: JackarooTabletopProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedMarbleId, setSelectedMarbleId] = useState<string | null>(null);
  const [subOption, setSubOption] = useState<string>("auto");
  const [isBusy, setIsBusy] = useState(false);

  const anchorsRef = useRef<UnoAnimationAnchors>({
    arena: null,
    drawPile: null,
    discardPile: null,
    seats: { top: null, left: null, right: null, bottom: null },
  });

  const handleDrawPileRef = useCallback((el: HTMLDivElement | null) => {
    anchorsRef.current.drawPile = el;
  }, []);

  const handleDiscardPileRef = useCallback((el: HTMLDivElement | null) => {
    anchorsRef.current.discardPile = el;
  }, []);

  const mySeatIndex = Math.max(0, state.seatOrder.indexOf(myId));
  // Rotate board counter-clockwise by mySeatIndex so MY seat is ALWAYS at Bottom (0)!
  const viewRotation = (4 - mySeatIndex) % 4;

  const currentTurnPlayerId = state.seatOrder[state.currentTurnSeat] ?? null;
  const currentTurnPlayer = currentTurnPlayerId
    ? players[currentTurnPlayerId] ?? null
    : null;
  const isMyTurn =
    state.phase === "playing" && currentTurnPlayerId === myId;
  const isExchange = state.phase === "exchange";
  const myExchangeDone = Boolean(state.exchangePicks[myId]);

  const seats = useMemo(() => {
    const getSeatData = (offset: number) => {
      const seatIndex = (mySeatIndex + offset) % 4;
      const pid = state.seatOrder[seatIndex];
      return {
        seatIndex,
        player: pid ? players[pid] ?? null : null,
      };
    };
    return {
      bottom: getSeatData(0),
      left: getSeatData(1),
      top: getSeatData(2),
      right: getSeatData(3),
    };
  }, [mySeatIndex, state.seatOrder, players]);

  const seatPositionByPlayerId = useMemo(() => {
    const map: Record<string, TabletopSeatKey> = {};
    if (seats.bottom.player) map[seats.bottom.player.id] = "bottom";
    if (seats.left.player) map[seats.left.player.id] = "left";
    if (seats.top.player) map[seats.top.player.id] = "top";
    if (seats.right.player) map[seats.right.player.id] = "right";
    return map;
  }, [seats]);

  const selectedCard = useMemo(
    () => myHand.find((c) => c.id === selectedCardId) ?? null,
    [myHand, selectedCardId]
  );

  // Legal moves for every card in hand (for quick card playability highlight)
  const cardHasMoveMap = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!isMyTurn) return map;
    for (const card of myHand) {
      const moves = getLegalMovesForCard({
        card,
        marbles: state.marbles,
        seat: mySeatIndex,
        mode: state.rules.mode,
      });
      map.set(card.id, moves.length > 0);
    }
    return map;
  }, [isMyTurn, myHand, state.marbles, mySeatIndex, state.rules.mode]);

  const allLegalMovesForSelected = useMemo(() => {
    if (!isMyTurn || !selectedCard) return [];
    return getLegalMovesForCard({
      card: selectedCard,
      marbles: state.marbles,
      seat: mySeatIndex,
      mode: state.rules.mode,
    });
  }, [isMyTurn, selectedCard, state.marbles, mySeatIndex, state.rules.mode]);

  // Filter moves based on subOption (e.g. K spawn vs 13, A spawn/1/11, 7 split, Joker mode)
  const filteredMoves = useMemo(() => {
    if (!selectedCard) return [];
    if (subOption === "auto") return allLegalMovesForSelected;

    if (subOption === "spawn") {
      return allLegalMovesForSelected.filter((m) => m.type === "spawn");
    }
    if (subOption === "swap") {
      return allLegalMovesForSelected.filter((m) => m.type === "swap");
    }
    if (subOption.startsWith("fwd_")) {
      const steps = Number.parseInt(subOption.slice(4), 10);
      return allLegalMovesForSelected.filter(
        (m) => m.type === "forward" && m.steps === steps
      );
    }
    if (subOption.startsWith("split_")) {
      const stepsA = Number.parseInt(subOption.slice(6), 10);
      if (stepsA === 7) {
        return allLegalMovesForSelected.filter(
          (m) => m.type === "forward" && m.steps === 7
        );
      }
      return allLegalMovesForSelected.filter(
        (m) => m.type === "split7" && m.stepsA === stepsA
      );
    }
    return allLegalMovesForSelected;
  }, [selectedCard, subOption, allLegalMovesForSelected]);

  // Determine which marbles on the board are selectable / swap-targets right now
  const { selectableMarbleIds, targetMarbleIds } = useMemo(() => {
    const selectable = new Set<string>();
    const targets = new Set<string>();

    if (!isMyTurn || !selectedCard) {
      return { selectableMarbleIds: selectable, targetMarbleIds: targets };
    }

    // If first marble already selected for Swap or Split7, highlight valid second marbles!
    if (selectedMarbleId) {
      for (const m of filteredMoves) {
        if (m.type === "swap" && m.marbleId === selectedMarbleId) {
          targets.add(m.targetMarbleId);
        } else if (m.type === "split7" && m.marbleAId === selectedMarbleId) {
          targets.add(m.marbleBId);
        }
      }
      if (targets.size > 0) {
        selectable.add(selectedMarbleId);
        return { selectableMarbleIds: selectable, targetMarbleIds: targets };
      }
    }

    for (const m of filteredMoves) {
      if (m.type === "split7") {
        selectable.add(m.marbleAId);
      } else {
        selectable.add(m.marbleId);
      }
    }
    return { selectableMarbleIds: selectable, targetMarbleIds: targets };
  }, [isMyTurn, selectedCard, selectedMarbleId, filteredMoves]);

  const resetSelection = () => {
    setSelectedCardId(null);
    setSelectedMarbleId(null);
    setSubOption("auto");
  };

  const executeMove = async (cardId: string, move: JackarooMove) => {
    setIsBusy(true);
    try {
      await onPlayMove(cardId, move);
      resetSelection();
    } finally {
      setIsBusy(false);
    }
  };

  const handleCardSelect = (card: JackarooCard) => {
    if (isBusy) return;
    if (selectedCardId === card.id) {
      resetSelection();
      return;
    }
    setSelectedCardId(card.id);
    setSelectedMarbleId(null);

    if (card.rank === "7") {
      setSubOption("split_7");
    } else if (card.rank === "JOKER") {
      setSubOption("spawn");
    } else {
      setSubOption("auto");
    }
  };

  const handleMarbleClick = useCallback(
    (marbleId: string) => {
      if (!isMyTurn || !selectedCard || isBusy) return;

      // Case 1: Completing 2-step Swap or Split7
      if (selectedMarbleId && marbleId !== selectedMarbleId) {
        const pairMove = filteredMoves.find(
          (m) =>
            (m.type === "swap" &&
              m.marbleId === selectedMarbleId &&
              m.targetMarbleId === marbleId) ||
            (m.type === "split7" &&
              m.marbleAId === selectedMarbleId &&
              m.marbleBId === marbleId)
        );
        if (pairMove) {
          void executeMove(selectedCard.id, pairMove);
          return;
        }
      }

      // Case 2: Single-marble move (spawn / forward / backward4)
      const directMoves = filteredMoves.filter(
        (m) =>
          (m.type === "spawn" ||
            m.type === "forward" ||
            m.type === "backward4") &&
          m.marbleId === marbleId
      );
      if (directMoves.length === 1) {
        void executeMove(selectedCard.id, directMoves[0]);
        return;
      }

      // Case 3: Needs second marble (Swap or Split7) or multiple options on same marble
      setSelectedMarbleId(marbleId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isMyTurn, selectedCard, isBusy, selectedMarbleId, filteredMoves]
  );

  const handleConfirmExchange = async () => {
    if (!selectedCard || isBusy || myExchangeDone) return;
    setIsBusy(true);
    try {
      await onExchangeCard(selectedCard.id);
      resetSelection();
    } finally {
      setIsBusy(false);
    }
  };

  const handleQuickPlayButton = async () => {
    if (!selectedCard || isBusy || !isMyTurn) return;
    if (filteredMoves.length === 1) {
      await executeMove(selectedCard.id, filteredMoves[0]);
      return;
    }
    // If a single marble has a clear single move
    if (selectedMarbleId) {
      const m = filteredMoves.find(
        (mv) =>
          (mv.type === "spawn" ||
            mv.type === "forward" ||
            mv.type === "backward4") &&
          mv.marbleId === selectedMarbleId
      );
      if (m) await executeMove(selectedCard.id, m);
    }
  };

  const handleBurnSelected = async () => {
    if (!selectedCard || isBusy || !isMyTurn) return;
    setIsBusy(true);
    try {
      await onBurnCard(selectedCard.id);
      resetSelection();
    } finally {
      setIsBusy(false);
    }
  };

  const myColor = SEAT_COLORS[mySeatIndex % 4];
  const exchangeCount = Object.keys(state.exchangePicks).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
      {/* Compact Top Status Strip (shrink-0) */}
      <section className="shrink-0 rounded-2xl border border-[#c99738]/40 bg-[var(--bg-surface-solid)] px-3 py-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/60"
                style={{ backgroundColor: SEAT_COLOR_HEX[myColor] }}
              />
              <span>لونك: {SEAT_COLOR_LABELS[myColor]}</span>
            </span>

            <span className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
              <Users className="h-3 w-3 text-[var(--accent-text)]" />
              <span>
                {state.rules.mode === "teams" ? "فرق 2×2" : "فردي"}
              </span>
            </span>

            {isExchange && (
              <span className="rounded-xl bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-slate-950">
                🔀 التبديل ({exchangeCount}/4)
              </span>
            )}
          </div>

          {state.lastActionText && (
            <span className="max-w-[260px] truncate text-[11px] font-bold text-[var(--text-muted)] sm:max-w-[340px]">
              {state.lastActionText}
            </span>
          )}
        </div>
      </section>

      {/* Tabletop Arena (flex-1 min-h-0): Top + [Right | Octagonal Board | Left] + Bottom */}
      <div
        ref={(el) => {
          anchorsRef.current.arena = el;
        }}
        className="relative flex min-h-0 flex-1 flex-col gap-1 overflow-hidden"
      >
        {/* TOP SEAT: Facing Partner / Opponent */}
        <div
          ref={(el) => {
            anchorsRef.current.seats.top = el;
          }}
          className="flex h-[18%] min-h-[64px] max-h-[124px] shrink-0 items-center justify-center"
        >
          <JackarooSeat
            player={seats.top.player}
            seatIndex={seats.top.seatIndex}
            stream={
              seats.top.player
                ? remoteStreams[seats.top.player.id] ?? null
                : null
            }
            isLocal={false}
            isPartner={state.rules.mode === "teams"}
            isHostViewer={isHostViewer}
            isCameraOff={false}
            facingMode="user"
            connectionState={
              seats.top.player
                ? connectionStates[seats.top.player.id]
                : undefined
            }
            isCurrentTurn={
              state.phase === "playing" &&
              state.currentTurnSeat === seats.top.seatIndex
            }
            cardCount={
              seats.top.player ? state.handCounts[seats.top.player.id] ?? 0 : 0
            }
            orientation="horizontal"
            onKick={onKickPlayer}
            onReconnect={onReconnectPeer}
          />
        </div>

        {/* MIDDLE ROW: Compact Right Seat + Spacious Octagonal Board + Compact Left Seat */}
        <div className="flex min-h-0 flex-1 items-stretch justify-center gap-1.5 overflow-hidden sm:gap-2">
          {/* RIGHT SEAT (compact so it never crowds the octagonal board) */}
          <div
            ref={(el) => {
              anchorsRef.current.seats.right = el;
            }}
            className="flex min-h-0 w-[18%] min-w-[70px] max-w-[138px] shrink-0 flex-col"
          >
            <JackarooSeat
              player={seats.right.player}
              seatIndex={seats.right.seatIndex}
              stream={
                seats.right.player
                  ? remoteStreams[seats.right.player.id] ?? null
                  : null
              }
              isLocal={false}
              isPartner={false}
              isHostViewer={isHostViewer}
              isCameraOff={false}
              facingMode="user"
              connectionState={
                seats.right.player
                  ? connectionStates[seats.right.player.id]
                  : undefined
              }
              isCurrentTurn={
                state.phase === "playing" &&
                state.currentTurnSeat === seats.right.seatIndex
              }
              cardCount={
                seats.right.player
                  ? state.handCounts[seats.right.player.id] ?? 0
                  : 0
              }
              orientation="vertical"
              onKick={onKickPlayer}
              onReconnect={onReconnectPeer}
            />
          </div>

          {/* CENTER OCTAGONAL BLACK & GOLD BOARD */}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-0.5">
            <JackarooBoard
              marbles={state.marbles}
              viewRotation={viewRotation}
              discardTop={state.discardTop}
              drawPileCount={state.drawPileCount}
              selectableMarbleIds={selectableMarbleIds}
              selectedMarbleId={selectedMarbleId}
              targetMarbleIds={targetMarbleIds}
              eatenMarbleId={state.lastEvent?.eatenMarbleId ?? null}
              eatenEventId={state.lastEvent?.id ?? null}
              onSelectMarble={handleMarbleClick}
              onDrawPileRef={handleDrawPileRef}
              onDiscardPileRef={handleDiscardPileRef}
            />
          </div>

          {/* LEFT SEAT (compact so it never crowds the octagonal board) */}
          <div
            ref={(el) => {
              anchorsRef.current.seats.left = el;
            }}
            className="flex min-h-0 w-[18%] min-w-[70px] max-w-[138px] shrink-0 flex-col"
          >
            <JackarooSeat
              player={seats.left.player}
              seatIndex={seats.left.seatIndex}
              stream={
                seats.left.player
                  ? remoteStreams[seats.left.player.id] ?? null
                  : null
              }
              isLocal={false}
              isPartner={false}
              isHostViewer={isHostViewer}
              isCameraOff={false}
              facingMode="user"
              connectionState={
                seats.left.player
                  ? connectionStates[seats.left.player.id]
                  : undefined
              }
              isCurrentTurn={
                state.phase === "playing" &&
                state.currentTurnSeat === seats.left.seatIndex
              }
              cardCount={
                seats.left.player
                  ? state.handCounts[seats.left.player.id] ?? 0
                  : 0
              }
              orientation="vertical"
              onKick={onKickPlayer}
              onReconnect={onReconnectPeer}
            />
          </div>
        </div>

        {/* BOTTOM SEAT: YOUR Camera + Clearly Separated "دورك الآن" Turn Badge */}
        <div
          ref={(el) => {
            anchorsRef.current.seats.bottom = el;
          }}
          className="flex h-[16%] min-h-[60px] max-h-[108px] shrink-0 items-center justify-center gap-2"
        >
          <JackarooSeat
            player={seats.bottom.player}
            seatIndex={seats.bottom.seatIndex}
            stream={localStream}
            isLocal={true}
            isPartner={false}
            isHostViewer={isHostViewer}
            isCameraOff={isCameraOff}
            facingMode={facingMode}
            isCurrentTurn={isMyTurn}
            cardCount={myHand.length}
            orientation="horizontal"
            onLocalVideoRef={onLocalVideoRef}
          />
          <div className="flex shrink-0 flex-col items-start gap-1">
            <span
              className={`rounded-xl px-3 py-1 text-xs font-black shadow-xs ${
                isExchange
                  ? "bg-amber-400 text-slate-950"
                  : isMyTurn
                  ? "bg-theme-gradient text-[var(--accent-fg)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] text-[var(--text-secondary)]"
              }`}
            >
              {isExchange
                ? "🔀 مرحلة التبديل"
                : isMyTurn
                ? "⚡ دورك الآن"
                : currentTurnPlayer?.isBot
                ? `🤖 ${currentTurnPlayer.name} يفكّر...`
                : `دور: ${currentTurnPlayer?.name ?? "..."}`}
            </span>
          </div>
        </div>

        {/* Isolated GPU Flying Cards & Eat/Swap Pop Badges Layer (pointer-events-none, z-40) */}
        <JackarooAnimationsOverlay
          lastEvent={state.lastEvent}
          seatPositionByPlayerId={seatPositionByPlayerId}
          anchorsRef={anchorsRef}
        />
      </div>

      {/* Separated Action Controls + 4-Card Hand Strip (shrink-0, zero overlap!) */}
      <section className="shrink-0 space-y-1.5 rounded-2xl border border-[#c99738]/40 bg-[var(--bg-surface-solid)] px-2.5 py-1.5">
        {/* Dedicated Action Buttons Row: (العب الورقة / تبديل / تجاوز الدور) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-subtle)] pb-1.5 text-[11px]">
          {isExchange ? (
            <>
              <span className="font-bold text-[var(--accent-text)]">
                {myExchangeDone
                  ? "✅ تم اختيار ورقتك — بانتظار البقية..."
                  : state.rules.mode === "teams"
                  ? "اختر ورقة من الأسفل ثم اضغط تبديل مع شريكك"
                  : "اختر ورقة من الأسفل ثم اضغط تبديل"}
              </span>
              <button
                type="button"
                disabled={!selectedCard || myExchangeDone || isBusy}
                onClick={() => void handleConfirmExchange()}
                className="bg-theme-gradient flex items-center gap-1 rounded-xl px-3.5 py-1.5 font-black text-[var(--accent-fg)] disabled:opacity-45"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>تبديل</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1">
                {isMyTurn && selectedCard ? (
                  <>
                    <span className="font-extrabold text-[var(--text-primary)]">
                      {getCardRankLabel(selectedCard.rank)}
                    </span>

                    {selectedCard.rank === "K" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSubOption("spawn");
                            setSelectedMarbleId(null);
                          }}
                          className={`rounded-lg px-2 py-0.5 font-bold ${
                            subOption === "spawn"
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "bg-[var(--bg-control)] text-[var(--text-primary)]"
                          }`}
                        >
                          إخراج
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubOption("fwd_13");
                            setSelectedMarbleId(null);
                          }}
                          className={`rounded-lg px-2 py-0.5 font-bold ${
                            subOption === "fwd_13"
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "bg-[var(--bg-control)] text-[var(--text-primary)]"
                          }`}
                        >
                          13 خطوة
                        </button>
                      </>
                    )}

                    {selectedCard.rank === "A" &&
                      (
                        [
                          ["spawn", "إخراج"],
                          ["fwd_1", "1"],
                          ["fwd_11", "11"],
                        ] as const
                      ).map(([key, lbl]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setSubOption(key);
                            setSelectedMarbleId(null);
                          }}
                          className={`rounded-lg px-2 py-0.5 font-bold ${
                            subOption === key
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "bg-[var(--bg-control)] text-[var(--text-primary)]"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}

                    {selectedCard.rank === "7" &&
                      SPLIT7_OPTIONS.map(([a, b]) => {
                        const key = `split_${a}`;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setSubOption(key);
                              setSelectedMarbleId(null);
                            }}
                            className={`rounded-lg px-1.5 py-0.5 font-mono font-bold ${
                              subOption === key
                                ? "bg-theme-gradient text-[var(--accent-fg)]"
                                : "bg-[var(--bg-control)] text-[var(--text-primary)]"
                            }`}
                          >
                            {b === 0 ? "7" : `${a}+${b}`}
                          </button>
                        );
                      })}

                    {selectedCard.rank === "JOKER" &&
                      (
                        [
                          ["spawn", "إخراج"],
                          ["swap", "تبديل J"],
                          ["fwd_1", "1"],
                          ["fwd_5", "5"],
                          ["fwd_10", "10"],
                          ["fwd_13", "13"],
                        ] as const
                      ).map(([key, lbl]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setSubOption(key);
                            setSelectedMarbleId(null);
                          }}
                          className={`rounded-lg px-1.5 py-0.5 font-bold ${
                            subOption === key
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "bg-[var(--bg-control)] text-[var(--text-primary)]"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                  </>
                ) : (
                  <span className="font-bold text-[var(--text-muted)]">
                    {isMyTurn
                      ? "اختر ورقة من الأسفل ثم حرّك خرزتك المضيئة"
                      : `أوراقك (${myHand.length})`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={
                    !isMyTurn ||
                    !selectedCard ||
                    filteredMoves.length !== 1 ||
                    isBusy
                  }
                  onClick={() => void handleQuickPlayButton()}
                  className="bg-theme-gradient flex items-center gap-1 rounded-xl px-3 py-1 font-black text-[var(--accent-fg)] disabled:opacity-40"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>العب الورقة</span>
                </button>
                <button
                  type="button"
                  disabled={!isMyTurn || !selectedCard || isBusy}
                  onClick={() => void handleBurnSelected()}
                  className="flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/12 px-2.5 py-1 font-bold text-rose-500 hover:bg-rose-500/20 disabled:opacity-40"
                >
                  <SkipForward className="h-3 w-3" />
                  <span>تجاوز الدور</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* 4-Card Hand Strip */}
        <div className="flex items-end justify-center gap-2 overflow-x-auto pb-0.5 pt-1.5">
          {myHand.length === 0 ? (
            <p className="py-2 text-xs font-bold text-[var(--text-muted)]">
              انتهت أوراقك لهذا الدور — بانتظار التوزيع الجديد
            </p>
          ) : (
            myHand.map((card) => {
              const hasMove = isExchange
                ? !myExchangeDone
                : isMyTurn && (cardHasMoveMap.get(card.id) ?? false);
              return (
                <JackarooCardView
                  key={card.id}
                  card={card}
                  size="sm"
                  selected={selectedCardId === card.id}
                  playable={hasMove}
                  disabled={(!isMyTurn && !isExchange) || myExchangeDone || isBusy}
                  onClick={() => handleCardSelect(card)}
                />
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

interface JackarooRoundResultOverlayProps {
  state: JackarooState;
  players: Player[];
  isHost: boolean;
  onNewRound: () => Promise<void>;
  onOpenGameSwitcher: () => void;
  onReturnToLobby: () => Promise<void>;
}

const RANK_MEDALS = ["🥇", "🥈", "🥉", "4️⃣"];

export function JackarooRoundResultOverlay({
  state,
  players,
  isHost,
  onNewRound,
  onOpenGameSwitcher,
  onReturnToLobby,
}: JackarooRoundResultOverlayProps) {
  const [isActing, setIsActing] = useState(false);

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.joinedAt - b.joinedAt;
  });

  const runAction = async (fn: () => Promise<void>) => {
    setIsActing(true);
    try {
      await fn();
    } finally {
      setIsActing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
      <div className="animate-pop-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] shadow-2xl">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft-bg)] p-5 text-center">
          <div className="bg-theme-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--accent-fg)]">
            <Trophy className="h-8 w-8" />
          </div>
          <p className="mt-2 flex items-center justify-center gap-1 text-xs font-bold text-[var(--accent-text)]">
            <Flame className="h-3.5 w-3.5" />
            <span>جاكارو • الجولة {state.roundNumber}</span>
          </p>
          <h2 className="mt-1 text-2xl font-black text-[var(--text-primary)]">
            🏆 الفائز: {state.winnerLabel ?? "الفائز"}!
          </h2>
        </div>

        <div className="space-y-3 p-5">
          <div className="space-y-2">
            {sorted.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                  state.winnerPlayerIds.includes(p.id)
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span>{RANK_MEDALS[idx] ?? "•"}</span>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <span className="text-sm font-extrabold text-[var(--text-primary)]">
                    {p.name}
                  </span>
                  {p.isHost && (
                    <Crown className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  )}
                </div>
                <span className="rounded-xl bg-[var(--bg-surface-solid)] px-3 py-1 text-sm font-black text-[var(--accent-text)]">
                  {p.score} {p.score === 1 ? "نقطة" : "نقاط"}
                </span>
              </div>
            ))}
          </div>

          {isHost ? (
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={isActing}
                onClick={() => void runAction(onNewRound)}
                className="bg-theme-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <RotateCcw className="h-5 w-5" />
                <span>جولة جديدة</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={onOpenGameSwitcher}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] py-2.5 text-xs font-extrabold text-[var(--accent-text)]"
                >
                  <Gamepad2 className="h-4 w-4" />
                  <span>تغيير اللعبة</span>
                </button>
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => void runAction(onReturnToLobby)}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-control)] py-2.5 text-xs font-bold text-[var(--text-primary)]"
                >
                  <Settings2 className="h-4 w-4" />
                  <span>إعدادات اللوبي</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="rounded-2xl bg-[var(--bg-subtle)] py-3 text-center text-xs font-bold text-[var(--text-muted)]">
              بانتظار المضيف لبدء جولة جديدة أو تغيير اللعبة...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
