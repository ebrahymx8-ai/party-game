"use client";

import { useEffect, useRef } from "react";
import {
  callUno,
  drawUnoCards,
  getUnoHandOnce,
  passUnoTurnAfterDraw,
  playUnoCard,
} from "@/lib/roomService";
import {
  decideBotUnoMove,
  getBotThinkDelayMs,
  shouldBotCallUno,
} from "@/lib/unoBotAI";
import type { GameId, Player, UnoState } from "@/types/game";

interface UseUnoBotControllerParams {
  roomCode: string;
  activeGame: GameId;
  unoState: UnoState;
  players: Record<string, Player>;
  isHost: boolean;
}

/**
 * Isolated Host-only controller that executes Smart AI Bot turns in UNO.
 * Lives completely outside VideoTile/CameraGrid so bot moves never interrupt WebRTC.
 */
export function useUnoBotController({
  roomCode,
  activeGame,
  unoState,
  players,
  isHost,
}: UseUnoBotControllerParams): void {
  const isExecutingRef = useRef(false);

  const currentTurnPlayerId =
    unoState.phase === "playing"
      ? unoState.playerOrder[unoState.currentTurnIndex] ?? null
      : null;

  const activeBot =
    currentTurnPlayerId && players[currentTurnPlayerId]?.isBot
      ? players[currentTurnPlayerId]
      : null;

  // Stable key that changes whenever a new bot turn or post-draw decision starts
  const turnKey =
    isHost && activeGame === "uno" && activeBot
      ? `${unoState.roundNumber}:${unoState.currentTurnIndex}:${activeBot.id}:${unoState.pendingDraw}:${unoState.drawnPlayableCardId ?? ""}:${unoState.discardTop?.id ?? ""}`
      : null;

  const latestStateRef = useRef(unoState);
  useEffect(() => {
    latestStateRef.current = unoState;
  }, [unoState]);

  useEffect(() => {
    if (!turnKey || !activeBot) return;

    let cancelled = false;
    const delayMs = getBotThinkDelayMs();

    const timer = setTimeout(() => {
      if (cancelled || isExecutingRef.current) return;
      isExecutingRef.current = true;

      void (async () => {
        try {
          const state = latestStateRef.current;
          if (state.phase !== "playing") return;
          if (state.playerOrder[state.currentTurnIndex] !== activeBot.id) return;

          const hand = await getUnoHandOnce(roomCode, activeBot.id);
          if (cancelled) return;

          const decision = decideBotUnoMove(state, hand);

          if (decision.type === "play") {
            // 85% auto-call UNO when dropping from 2 cards to 1 card; 15% forget chance!
            if (hand.length === 2 && shouldBotCallUno()) {
              await callUno({ roomCode, playerId: activeBot.id });
            }
            if (cancelled) return;
            await playUnoCard({
              roomCode,
              playerId: activeBot.id,
              cardId: decision.card.id,
              chosenColor: decision.chosenColor,
            });
          } else if (decision.type === "draw") {
            await drawUnoCards({ roomCode, playerId: activeBot.id });
          } else {
            await passUnoTurnAfterDraw({ roomCode, playerId: activeBot.id });
          }
        } catch {
          // Ignore transient race if round ended or bot was removed mid-turn
        } finally {
          isExecutingRef.current = false;
        }
      })();
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [turnKey, activeBot, roomCode]);
}
