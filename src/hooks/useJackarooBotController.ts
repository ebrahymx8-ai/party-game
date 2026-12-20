"use client";

import { useEffect, useRef } from "react";
import { chooseBotJackarooMove } from "@/lib/jackarooEngine";
import {
  burnJackarooCard,
  getJackarooHandOnce,
  playJackarooMove,
  submitJackarooExchange,
} from "@/lib/roomService";
import type { GameId, JackarooState, Player } from "@/types/game";

interface UseJackarooBotControllerParams {
  roomCode: string;
  activeGame: GameId;
  jackarooState: JackarooState;
  players: Record<string, Player>;
  isHost: boolean;
}

/**
 * Isolated Host-only AI controller for Jackaroo bots (exchange phase + turn play).
 * Runs completely outside VideoTile/CameraGrid so WebRTC never hiccups.
 */
export function useJackarooBotController({
  roomCode,
  activeGame,
  jackarooState,
  players,
  isHost,
}: UseJackarooBotControllerParams): void {
  const isBusyRef = useRef(false);
  const latestStateRef = useRef(jackarooState);

  useEffect(() => {
    latestStateRef.current = jackarooState;
  }, [jackarooState]);

  // 1) Exchange Phase: automatically pick 1 card for every bot seat that hasn't picked yet
  const pendingBotExchangeIdsKey =
    isHost && activeGame === "jackaroo" && jackarooState.phase === "exchange"
      ? jackarooState.seatOrder
          .filter(
            (pid) =>
              Boolean(players[pid]?.isBot) && !jackarooState.exchangePicks[pid]
          )
          .join(",")
      : "";

  useEffect(() => {
    if (!pendingBotExchangeIdsKey) return;
    const botIds = pendingBotExchangeIdsKey.split(",");
    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        for (const botId of botIds) {
          if (cancelled) return;
          try {
            const hand = await getJackarooHandOnce(roomCode, botId);
            if (cancelled || hand.length === 0) continue;
            // Prefer keeping K/A/JOKER; exchange a middle number card when available
            const toGive =
              hand.find(
                (c) => c.rank !== "K" && c.rank !== "A" && c.rank !== "JOKER"
              ) ?? hand[0];
            await submitJackarooExchange({
              roomCode,
              playerId: botId,
              cardId: toGive.id,
            });
          } catch {
            // ignore transient race
          }
        }
      })();
    }, 650);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pendingBotExchangeIdsKey, roomCode]);

  // 2) Playing Phase: execute active bot's turn with realistic 900ms - 1400ms delay
  const currentTurnPlayerId =
    jackarooState.phase === "playing"
      ? jackarooState.seatOrder[jackarooState.currentTurnSeat] ?? null
      : null;

  const activeBot =
    currentTurnPlayerId && players[currentTurnPlayerId]?.isBot
      ? players[currentTurnPlayerId]
      : null;

  const turnKey =
    isHost && activeGame === "jackaroo" && activeBot
      ? `${jackarooState.roundNumber}:${jackarooState.currentTurnSeat}:${activeBot.id}:${jackarooState.lastEvent?.id ?? ""}`
      : null;

  useEffect(() => {
    if (!turnKey || !activeBot) return;
    let cancelled = false;
    const delayMs = 900 + Math.floor(Math.random() * 500);

    const timer = setTimeout(() => {
      if (cancelled || isBusyRef.current) return;
      isBusyRef.current = true;

      void (async () => {
        try {
          const jk = latestStateRef.current;
          if (jk.phase !== "playing") return;
          if (jk.seatOrder[jk.currentTurnSeat] !== activeBot.id) return;

          const hand = await getJackarooHandOnce(roomCode, activeBot.id);
          if (cancelled || hand.length === 0) return;

          const decision = chooseBotJackarooMove({
            hand,
            marbles: jk.marbles,
            seat: jk.currentTurnSeat,
            mode: jk.rules.mode,
          });
          if (!decision || cancelled) return;

          if ("burnCard" in decision) {
            await burnJackarooCard({
              roomCode,
              playerId: activeBot.id,
              cardId: decision.burnCard.id,
            });
          } else {
            await playJackarooMove({
              roomCode,
              playerId: activeBot.id,
              cardId: decision.card.id,
              move: decision.move,
            });
          }
        } catch {
          // ignore transient race
        } finally {
          isBusyRef.current = false;
        }
      })();
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [turnKey, activeBot, roomCode]);
}
