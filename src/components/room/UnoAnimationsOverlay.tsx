"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { UnoActionEvent, UnoCard } from "@/types/game";
import { JibhaCardBack, UnoCardView } from "@/components/room/UnoCardView";

export type TabletopSeatKey = "top" | "left" | "right" | "bottom";

export interface UnoAnimationAnchors {
  arena: HTMLDivElement | null;
  drawPile: HTMLDivElement | null;
  discardPile: HTMLDivElement | null;
  seats: Record<TabletopSeatKey, HTMLDivElement | null>;
}

interface FlyingCardItem {
  id: string;
  kind: "play" | "draw";
  card?: UnoCard;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  endRot: number;
  delayMs: number;
}

interface FloatingBadgeItem {
  id: string;
  text: string;
  tone: "skip" | "draw";
  x: number;
  y: number;
}

interface UnoAnimationsOverlayProps {
  lastEvent: UnoActionEvent | null | undefined;
  seatPositionByPlayerId: Record<string, TabletopSeatKey>;
  anchorsRef: React.RefObject<UnoAnimationAnchors>;
}

const CARD_HALF_W = 29;
const CARD_HALF_H = 42;

function getElementCenterRelative(
  el: HTMLElement | null,
  arenaRect: DOMRect
): { x: number; y: number } | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    x: r.left - arenaRect.left + r.width / 2,
    y: r.top - arenaRect.top + r.height / 2,
  };
}

function getFallbackSeatPoint(
  seat: TabletopSeatKey,
  arenaRect: DOMRect
): { x: number; y: number } {
  switch (seat) {
    case "top":
      return { x: arenaRect.width * 0.5, y: arenaRect.height * 0.12 };
    case "bottom":
      return { x: arenaRect.width * 0.5, y: arenaRect.height * 0.88 };
    case "left":
      return { x: arenaRect.width * 0.14, y: arenaRect.height * 0.5 };
    case "right":
      return { x: arenaRect.width * 0.86, y: arenaRect.height * 0.5 };
  }
}

function UnoAnimationsOverlayComponent({
  lastEvent,
  seatPositionByPlayerId,
  anchorsRef,
}: UnoAnimationsOverlayProps) {
  const [cardFlightQueue, setCardFlightQueue] = useState<FlyingCardItem[]>([]);
  const [floatingBadges, setFloatingBadges] = useState<FloatingBadgeItem[]>([]);

  // Initialize with initial event id so page refresh doesn't replay stale animations
  const lastHandledIdRef = useRef<string | null>(lastEvent?.id ?? null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);

  useEffect(() => {
    if (!lastEvent || lastEvent.id === lastHandledIdRef.current) return;
    lastHandledIdRef.current = lastEvent.id;

    const rafId = window.requestAnimationFrame(() => {
      const anchors = anchorsRef.current;
      const arena = anchors?.arena;
      if (!arena) return;

      const arenaRect = arena.getBoundingClientRect();
      if (arenaRect.width === 0 || arenaRect.height === 0) return;

      const centerFallback = {
        x: arenaRect.width / 2,
        y: arenaRect.height / 2,
      };
      const discardPt =
        getElementCenterRelative(anchors.discardPile, arenaRect) ??
        centerFallback;
      const drawPt =
        getElementCenterRelative(anchors.drawPile, arenaRect) ?? centerFallback;

      const actorSeat = seatPositionByPlayerId[lastEvent.actorId] ?? "bottom";
      const actorPt =
        getElementCenterRelative(anchors.seats[actorSeat], arenaRect) ??
        getFallbackSeatPoint(actorSeat, arenaRect);

      if (lastEvent.type === "play" && lastEvent.card) {
        const flightId = `fly_${lastEvent.id}`;
        const randomRot = Math.round((Math.random() * 14 - 7) * 10) / 10;

        const newItem: FlyingCardItem = {
          id: flightId,
          kind: "play",
          card: lastEvent.card,
          fromX: actorPt.x - CARD_HALF_W,
          fromY: actorPt.y - CARD_HALF_H,
          toX: discardPt.x - CARD_HALF_W,
          toY: discardPt.y - CARD_HALF_H,
          endRot: randomRot,
          delayMs: 0,
        };

        setCardFlightQueue((prev) => [...prev, newItem]);

        const clearTimer = window.setTimeout(() => {
          setCardFlightQueue((prev) => prev.filter((i) => i.id !== flightId));
        }, 420);
        timersRef.current.push(clearTimer);

        // If Skip was played, flash a crisp "⊘ تم التخطي!" badge on the skipped player's seat
        if (lastEvent.skippedPlayerId) {
          const skipSeat =
            seatPositionByPlayerId[lastEvent.skippedPlayerId] ?? "top";
          const skipPt =
            getElementCenterRelative(anchors.seats[skipSeat], arenaRect) ??
            getFallbackSeatPoint(skipSeat, arenaRect);
          const badgeId = `skip_${lastEvent.id}`;

          setFloatingBadges((prev) => [
            ...prev,
            {
              id: badgeId,
              text: "⊘ تم التخطي!",
              tone: "skip",
              x: skipPt.x,
              y: skipPt.y,
            },
          ]);

          const badgeTimer = window.setTimeout(() => {
            setFloatingBadges((prev) => prev.filter((b) => b.id !== badgeId));
          }, 980);
          timersRef.current.push(badgeTimer);
        }
        return;
      }

      if (lastEvent.type === "draw" || lastEvent.type === "catch_uno") {
        const totalDrawn = Math.max(1, lastEvent.drawCount ?? 1);
        const visibleCount = Math.min(5, totalDrawn);
        const staggerMs = 80;
        const batchIds: string[] = [];
        const newFlights: FlyingCardItem[] = [];

        for (let i = 0; i < visibleCount; i++) {
          const id = `draw_${lastEvent.id}_${i}`;
          batchIds.push(id);
          const spreadAngle = (i - (visibleCount - 1) / 2) * 5;
          newFlights.push({
            id,
            kind: "draw",
            fromX: drawPt.x - CARD_HALF_W,
            fromY: drawPt.y - CARD_HALF_H,
            toX: actorPt.x - CARD_HALF_W,
            toY: actorPt.y - CARD_HALF_H,
            endRot: spreadAngle,
            delayMs: i * staggerMs,
          });
        }

        setCardFlightQueue((prev) => [...prev, ...newFlights]);

        const batchSet = new Set(batchIds);
        const clearFlightsTimer = window.setTimeout(() => {
          setCardFlightQueue((prev) => prev.filter((i) => !batchSet.has(i.id)));
        }, (visibleCount - 1) * staggerMs + 430);
        timersRef.current.push(clearFlightsTimer);

        // Show +2 / +4 / +6 pop badge beside the drawing seat for multi-card draws
        if (totalDrawn > 1) {
          const badgeId = `draw_badge_${lastEvent.id}`;
          setFloatingBadges((prev) => [
            ...prev,
            {
              id: badgeId,
              text: `+${totalDrawn}`,
              tone: "draw",
              x: actorPt.x,
              y: actorPt.y,
            },
          ]);

          const badgeTimer = window.setTimeout(() => {
            setFloatingBadges((prev) => prev.filter((b) => b.id !== badgeId));
          }, 1050);
          timersRef.current.push(badgeTimer);
        }
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [lastEvent, seatPositionByPlayerId, anchorsRef]);

  if (cardFlightQueue.length === 0 && floatingBadges.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40 overflow-hidden"
    >
      {/* Flying Cards (Play -> Discard, Draw -> Seat) */}
      {cardFlightQueue.map((item) => (
        <div
          key={item.id}
          style={
            {
              "--from-x": `${item.fromX}px`,
              "--from-y": `${item.fromY}px`,
              "--to-x": `${item.toX}px`,
              "--to-y": `${item.toY}px`,
              "--end-rot": `${item.endRot}deg`,
              animationDelay: `${item.delayMs}ms`,
            } as React.CSSProperties
          }
          className="animate-uno-card-fly absolute left-0 top-0"
        >
          {item.kind === "play" && item.card ? (
            <UnoCardView card={item.card} size="md" />
          ) : (
            <JibhaCardBack size="md" />
          )}
        </div>
      ))}

      {/* Floating +4 / +6 / ⊘ Skip Badges */}
      {floatingBadges.map((badge) => (
        <div
          key={badge.id}
          style={
            {
              "--pos-x": `${badge.x}px`,
              "--pos-y": `${badge.y}px`,
            } as React.CSSProperties
          }
          className="animate-uno-badge-pop absolute left-0 top-0 -ml-10 -mt-5"
        >
          <span
            className={`inline-flex items-center justify-center rounded-2xl border-2 border-white/90 px-3 py-1 text-sm font-black text-white shadow-xl ${
              badge.tone === "skip" ? "bg-amber-500 text-slate-950" : "bg-rose-600"
            }`}
          >
            {badge.text}
          </span>
        </div>
      ))}
    </div>
  );
}

export const UnoAnimationsOverlay = memo(UnoAnimationsOverlayComponent);
