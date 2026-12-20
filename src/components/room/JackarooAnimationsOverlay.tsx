"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { JackarooActionEvent, JackarooCard } from "@/types/game";
import type {
  TabletopSeatKey,
  UnoAnimationAnchors,
} from "@/components/room/UnoAnimationsOverlay";
import { JackarooCardView } from "@/components/room/JackarooCardView";
import { JibhaCardBack } from "@/components/room/UnoCardView";

interface FlyingCard {
  id: string;
  kind: "play" | "deal";
  card?: JackarooCard;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  endRot: number;
  delayMs: number;
}

interface PopBadge {
  id: string;
  text: string;
  tone: "eat" | "swap" | "exchange";
  x: number;
  y: number;
}

interface JackarooAnimationsOverlayProps {
  lastEvent: JackarooActionEvent | null | undefined;
  seatPositionByPlayerId: Record<string, TabletopSeatKey>;
  anchorsRef: React.RefObject<UnoAnimationAnchors>;
}

const CARD_HALF_W = 27;
const CARD_HALF_H = 37;

function getCenter(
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

function getFallbackSeat(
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

function JackarooAnimationsOverlayComponent({
  lastEvent,
  seatPositionByPlayerId,
  anchorsRef,
}: JackarooAnimationsOverlayProps) {
  const [cardFlightQueue, setCardFlightQueue] = useState<FlyingCard[]>([]);
  const [badges, setBadges] = useState<PopBadge[]>([]);

  const lastHandledIdRef = useRef<string | null>(lastEvent?.id ?? null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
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

      const center = { x: arenaRect.width / 2, y: arenaRect.height / 2 };
      const discardPt = getCenter(anchors.discardPile, arenaRect) ?? center;
      const drawPt = getCenter(anchors.drawPile, arenaRect) ?? center;

      // 1) Play / Burn card flight from player seat -> center discard pile
      if (
        (lastEvent.type === "play" || lastEvent.type === "burn") &&
        lastEvent.card &&
        lastEvent.actorId
      ) {
        const seatKey = seatPositionByPlayerId[lastEvent.actorId] ?? "bottom";
        const fromPt =
          getCenter(anchors.seats[seatKey], arenaRect) ??
          getFallbackSeat(seatKey, arenaRect);
        const flightId = `jk_fly_${lastEvent.id}`;
        const rot = Math.round((Math.random() * 14 - 7) * 10) / 10;

        setCardFlightQueue((prev) => [
          ...prev,
          {
            id: flightId,
            kind: "play",
            card: lastEvent.card,
            fromX: fromPt.x - CARD_HALF_W,
            fromY: fromPt.y - CARD_HALF_H,
            toX: discardPt.x - CARD_HALF_W,
            toY: discardPt.y - CARD_HALF_H,
            endRot: rot,
            delayMs: 0,
          },
        ]);

        const t1 = window.setTimeout(() => {
          setCardFlightQueue((prev) => prev.filter((i) => i.id !== flightId));
        }, 420);
        timersRef.current.push(t1);
      }

      // 2) Deal / Redeal staggered Jibha card backs flying from center deck -> all 4 seats (70ms stagger)
      if (lastEvent.type === "deal" || lastEvent.type === "exchange") {
        const seatKeys: TabletopSeatKey[] = ["bottom", "left", "top", "right"];
        const batchIds: string[] = [];
        const flights: FlyingCard[] = [];

        seatKeys.forEach((seatKey, idx) => {
          const toPt =
            getCenter(anchors.seats[seatKey], arenaRect) ??
            getFallbackSeat(seatKey, arenaRect);
          const id = `jk_deal_${lastEvent.id}_${idx}`;
          batchIds.push(id);
          flights.push({
            id,
            kind: "deal",
            fromX: drawPt.x - CARD_HALF_W,
            fromY: drawPt.y - CARD_HALF_H,
            toX: toPt.x - CARD_HALF_W,
            toY: toPt.y - CARD_HALF_H,
            endRot: (idx - 1.5) * 6,
            delayMs: idx * 70,
          });
        });

        setCardFlightQueue((prev) => [...prev, ...flights]);
        const batchSet = new Set(batchIds);
        const tDeal = window.setTimeout(() => {
          setCardFlightQueue((prev) => prev.filter((i) => !batchSet.has(i.id)));
        }, seatKeys.length * 70 + 420);
        timersRef.current.push(tDeal);
      }

      // 3) Pop badges for Eating an opponent marble or Swapping with J
      if (lastEvent.eatenMarbleId) {
        const badgeId = `eat_${lastEvent.id}`;
        setBadges((prev) => [
          ...prev,
          {
            id: badgeId,
            text: "💥 أكل خرزة!",
            tone: "eat",
            x: center.x,
            y: center.y,
          },
        ]);
        const tb = window.setTimeout(() => {
          setBadges((prev) => prev.filter((b) => b.id !== badgeId));
        }, 980);
        timersRef.current.push(tb);
      } else if (lastEvent.swappedMarbleIds) {
        const badgeId = `swap_${lastEvent.id}`;
        setBadges((prev) => [
          ...prev,
          {
            id: badgeId,
            text: "🔀 تبديل J!",
            tone: "swap",
            x: center.x,
            y: center.y,
          },
        ]);
        const tb = window.setTimeout(() => {
          setBadges((prev) => prev.filter((b) => b.id !== badgeId));
        }, 980);
        timersRef.current.push(tb);
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [lastEvent, seatPositionByPlayerId, anchorsRef]);

  if (cardFlightQueue.length === 0 && badges.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40 overflow-hidden"
    >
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
            <JackarooCardView card={item.card} size="sm" />
          ) : (
            <JibhaCardBack size="sm" />
          )}
        </div>
      ))}

      {badges.map((badge) => (
        <div
          key={badge.id}
          style={
            {
              "--pos-x": `${badge.x}px`,
              "--pos-y": `${badge.y}px`,
            } as React.CSSProperties
          }
          className="animate-uno-badge-pop absolute left-0 top-0 -ml-14 -mt-5"
        >
          <span
            className={`inline-flex items-center justify-center rounded-2xl border-2 border-white/90 px-3 py-1 text-sm font-black shadow-xl ${
              badge.tone === "eat"
                ? "bg-rose-600 text-white"
                : "bg-amber-400 text-slate-950"
            }`}
          >
            {badge.text}
          </span>
        </div>
      ))}
    </div>
  );
}

export const JackarooAnimationsOverlay = memo(
  JackarooAnimationsOverlayComponent
);
