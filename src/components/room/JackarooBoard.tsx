"use client";

import { memo, useId, useMemo } from "react";
import {
  getBaseHolePoint,
  getMarblePoint,
  getOctagonPointsAttr,
  getSafeHolePoint,
  getSeatHomeEntry,
  getSeatStartHole,
  getSuitEmblemPoint,
  getTrackHolePoint,
  getTrackNumberPoint,
  QUADRANT_LENGTH,
  rotateBoardPoint,
  SAFE_LENGTH,
  SEAT_COLOR_DARK,
  SEAT_COLOR_HEX,
  SEAT_COLOR_HIGHLIGHT,
  SEAT_COLORS,
  SEAT_SUITS,
  TRACK_LENGTH,
} from "@/lib/jackarooEngine";
import type { JackarooCard, JackarooMarble } from "@/types/game";
import { JackarooCardView } from "@/components/room/JackarooCardView";
import { JibhaCardBack } from "@/components/room/UnoCardView";

interface JackarooBoardProps {
  marbles: JackarooMarble[];
  viewRotation: number; // quarter turns so local player's seat sits at Bottom
  discardTop: JackarooCard | null;
  drawPileCount: number;
  selectableMarbleIds: Set<string>;
  selectedMarbleId: string | null;
  targetMarbleIds: Set<string>;
  eatenMarbleId: string | null;
  eatenEventId: string | null;
  onSelectMarble: (marbleId: string) => void;
  onDrawPileRef: (el: HTMLDivElement | null) => void;
  onDiscardPileRef: (el: HTMLDivElement | null) => void;
}

const OUTER_OCT_POINTS = getOctagonPointsAttr(49.1);
const INNER_TRIM_POINTS = getOctagonPointsAttr(46.8);
const TRACK_RING_POINTS = getOctagonPointsAttr(42.8);
const CENTER_BEIGE_POINTS = getOctagonPointsAttr(18.6);
const CENTER_BEIGE_INNER_POINTS = getOctagonPointsAttr(17.1);

function JackarooBoardComponent({
  marbles,
  viewRotation,
  discardTop,
  drawPileCount,
  selectableMarbleIds,
  selectedMarbleId,
  targetMarbleIds,
  eatenMarbleId,
  eatenEventId,
  onSelectMarble,
  onDrawPileRef,
  onDiscardPileRef,
}: JackarooBoardProps) {
  const uid = useId();
  const goldGradId = `jk-gold-${uid}`;
  const ebonyGradId = `jk-ebony-${uid}`;
  const beigeGradId = `jk-beige-${uid}`;

  // Precompute all 72 numbered track holes, 16 safe holes, 16 base holes & 4 cardinal suits rotated for viewer
  const boardGeometry = useMemo(() => {
    const startHoleColor = new Map<number, string>();
    const entryHoleColor = new Map<number, string>();
    for (let seat = 0; seat < 4; seat++) {
      const hex = SEAT_COLOR_HEX[SEAT_COLORS[seat]];
      startHoleColor.set(getSeatStartHole(seat), hex);
      entryHoleColor.set(getSeatHomeEntry(seat), hex);
    }

    const track = Array.from({ length: TRACK_LENGTH }, (_, idx) => {
      const pt = rotateBoardPoint(getTrackHolePoint(idx), viewRotation);
      const numPt = rotateBoardPoint(getTrackNumberPoint(idx), viewRotation);
      return {
        idx,
        displayNumber: (idx % QUADRANT_LENGTH) + 1, // 1..18 per quadrant
        x: pt.x,
        y: pt.y,
        nx: numPt.x,
        ny: numPt.y,
        startColor: startHoleColor.get(idx) ?? null,
        entryColor: entryHoleColor.get(idx) ?? null,
      };
    });

    const safes: Array<{ key: string; x: number; y: number; color: string }> =
      [];
    const bases: Array<{ key: string; x: number; y: number; color: string }> =
      [];
    const pockets: Array<{ key: string; cx: number; cy: number; color: string }> =
      [];
    const suits: Array<{
      key: string;
      x: number;
      y: number;
      symbol: string;
      isRed: boolean;
    }> = [];

    for (let seat = 0; seat < 4; seat++) {
      const hex = SEAT_COLOR_HEX[SEAT_COLORS[seat]];

      for (let pos = 0; pos < SAFE_LENGTH; pos++) {
        const sPt = rotateBoardPoint(getSafeHolePoint(seat, pos), viewRotation);
        safes.push({ key: `s_${seat}_${pos}`, x: sPt.x, y: sPt.y, color: hex });

        const bPt = rotateBoardPoint(getBaseHolePoint(seat, pos), viewRotation);
        bases.push({ key: `b_${seat}_${pos}`, x: bPt.x, y: bPt.y, color: hex });
      }

      const pocketCenter = rotateBoardPoint({ x: 28.15, y: 75.5 }, seat);
      const rotatedPocket = rotateBoardPoint(pocketCenter, viewRotation);
      pockets.push({
        key: `p_${seat}`,
        cx: rotatedPocket.x,
        cy: rotatedPocket.y,
        color: hex,
      });

      const suitPt = rotateBoardPoint(getSuitEmblemPoint(seat), viewRotation);
      const suitInfo = SEAT_SUITS[seat];
      suits.push({
        key: `suit_${seat}`,
        x: suitPt.x,
        y: suitPt.y,
        symbol: suitInfo.symbol,
        isRed: suitInfo.isRed,
      });
    }

    return { track, safes, bases, pockets, suits };
  }, [viewRotation]);

  return (
    <div className="relative aspect-square h-full max-h-full w-auto max-w-full select-none">
      {/* Luxury Octagonal Black & Gold SVG Board */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
      >
        <defs>
          <linearGradient
            id={goldGradId}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#f8e196" />
            <stop offset="45%" stopColor="#d4a64a" />
            <stop offset="100%" stopColor="#8c621b" />
          </linearGradient>

          <radialGradient id={ebonyGradId} cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#26221e" />
            <stop offset="65%" stopColor="#141316" />
            <stop offset="100%" stopColor="#09090b" />
          </radialGradient>

          <radialGradient id={beigeGradId} cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#f5ebd6" />
            <stop offset="70%" stopColor="#e6d6b8" />
            <stop offset="100%" stopColor="#d4c09b" />
          </radialGradient>
        </defs>

        {/* Outer Black Octagonal Wood Body with Metallic Gold Rim */}
        <polygon
          points={OUTER_OCT_POINTS}
          fill={`url(#${ebonyGradId})`}
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Inner Soft Gold Bevel Trim */}
        <polygon
          points={INNER_TRIM_POINTS}
          fill="none"
          stroke={`url(#${goldGradId})`}
          strokeOpacity="0.45"
          strokeWidth="0.45"
          strokeLinejoin="round"
        />

        {/* Engraved Track Path Guide */}
        <polygon
          points={TRACK_RING_POINTS}
          fill="none"
          stroke="#d4a64a"
          strokeOpacity="0.22"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />

        {/* 4 Safe-Lane Engraved Gold Channels */}
        <line x1="50" y1="92.8" x2="50" y2="71.5" stroke="#d4a64a" strokeOpacity="0.3" strokeWidth="1" />
        <line x1="7.2" y1="50" x2="28.5" y2="50" stroke="#d4a64a" strokeOpacity="0.3" strokeWidth="1" />
        <line x1="50" y1="7.2" x2="50" y2="28.5" stroke="#d4a64a" strokeOpacity="0.3" strokeWidth="1" />
        <line x1="92.8" y1="50" x2="71.5" y2="50" stroke="#d4a64a" strokeOpacity="0.3" strokeWidth="1" />

        {/* 4 Corner Base Pocket Frames */}
        {boardGeometry.pockets.map((p) => (
          <circle
            key={p.key}
            cx={p.cx}
            cy={p.cy}
            r="6.9"
            fill="#0b0b0e"
            fillOpacity="0.72"
            stroke={`url(#${goldGradId})`}
            strokeOpacity="0.55"
            strokeWidth="0.45"
          />
        ))}

        {/* Central Beige Octagon */}
        <polygon
          points={CENTER_BEIGE_POINTS}
          fill={`url(#${beigeGradId})`}
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
        <polygon
          points={CENTER_BEIGE_INNER_POINTS}
          fill="none"
          stroke="#b38732"
          strokeOpacity="0.4"
          strokeWidth="0.35"
          strokeLinejoin="round"
        />

        {/* 4 Cardinal Playing-Card Suit Emblems (♠ ♥ ♣ ♦) */}
        {boardGeometry.suits.map((s) => (
          <text
            key={s.key}
            x={s.x}
            y={s.y + 1.5}
            textAnchor="middle"
            fontSize="4.6"
            fontWeight="900"
            fill={s.isRed ? "#dc2626" : "#f3d27a"}
          >
            {s.symbol}
          </text>
        ))}

        {/* 72 Outer Octagonal Track Holes + Engraved 1..18 Numbers */}
        {boardGeometry.track.map((h) => (
          <g key={`t_${h.idx}`}>
            <circle
              cx={h.x}
              cy={h.y}
              r={h.startColor ? 1.58 : h.entryColor ? 1.5 : 1.25}
              fill="#070709"
              stroke={h.startColor ?? h.entryColor ?? "#cfa248"}
              strokeWidth={h.startColor || h.entryColor ? 0.6 : 0.32}
              strokeOpacity={h.startColor || h.entryColor ? 0.95 : 0.72}
            />
            <text
              x={h.nx}
              y={h.ny + 0.65}
              textAnchor="middle"
              fontSize="1.75"
              fontWeight="700"
              fill="#e2c37d"
              fillOpacity="0.78"
            >
              {h.displayNumber}
            </text>
          </g>
        ))}

        {/* 4 Colored Safe Zones (4 Goal Holes Each) */}
        {boardGeometry.safes.map((h) => (
          <circle
            key={h.key}
            cx={h.x}
            cy={h.y}
            r="1.65"
            fill="#0a0a0d"
            stroke={h.color}
            strokeWidth="0.72"
          />
        ))}

        {/* 4 Corner Base Home Holes (4 Each) */}
        {boardGeometry.bases.map((h) => (
          <circle
            key={h.key}
            cx={h.x}
            cy={h.y}
            r="1.7"
            fill="#07070a"
            stroke={h.color}
            strokeWidth="0.65"
            strokeOpacity="0.9"
          />
        ))}
      </svg>

      {/* Center Beige Octagon Card Piles: Jibha Draw Pile + Discard Pile */}
      <div className="pointer-events-none absolute inset-[35%] z-10 flex items-center justify-center gap-1.5 sm:gap-2">
        <div
          ref={onDrawPileRef}
          className="relative flex flex-col items-center"
        >
          <JibhaCardBack
            size="xs"
            className="h-[44px] w-[32px] rounded-lg border sm:h-[54px] sm:w-[38px]"
          />
          <span className="mt-0.5 rounded-full border border-[#c99738]/70 bg-[#141316] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#f5d882]">
            {drawPileCount}
          </span>
        </div>

        <div
          ref={onDiscardPileRef}
          className="relative flex flex-col items-center"
        >
          {discardTop ? (
            <JackarooCardView card={discardTop} size="xs" />
          ) : (
            <div className="flex h-[50px] w-[36px] items-center justify-center rounded-lg border border-dashed border-[#8c621b]/60 bg-[#dfd0b1]/70 text-[9px] font-extrabold text-[#5c3f14]">
              الرمي
            </div>
          )}
        </div>
      </div>

      {/* 16 Glossy GPU-Animated Marbles (Blue, Silver/White, Brown, Green) */}
      {marbles.map((marble) => {
        const pt = getMarblePoint(marble, viewRotation);
        const isSelectable = selectableMarbleIds.has(marble.id);
        const isSelected = selectedMarbleId === marble.id;
        const isSwapTarget = targetMarbleIds.has(marble.id);
        const isInteractive = isSelectable || isSwapTarget;
        const isJustEaten = eatenMarbleId === marble.id && Boolean(eatenEventId);
        const fallbackColor = SEAT_COLORS[marble.seat % 4];
        const hex = SEAT_COLOR_HEX[marble.color] ?? SEAT_COLOR_HEX[fallbackColor];
        const hi =
          SEAT_COLOR_HIGHLIGHT[marble.color] ??
          SEAT_COLOR_HIGHLIGHT[fallbackColor];
        const dk =
          SEAT_COLOR_DARK[marble.color] ?? SEAT_COLOR_DARK[fallbackColor];

        return (
          <div
            key={marble.id}
            style={{
              transform: `translate3d(${pt.x}%, ${pt.y}%, 0)`,
              transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="pointer-events-none absolute inset-0 z-20 will-change-transform"
          >
            <button
              key={isJustEaten ? `eaten_${eatenEventId}` : "idle"}
              type="button"
              disabled={!isInteractive}
              onClick={() => isInteractive && onSelectMarble(marble.id)}
              aria-label={`خرزة ${marble.color}`}
              style={{
                background: `radial-gradient(circle at 30% 26%, ${hi} 0%, ${hex} 46%, ${dk} 100%)`,
                boxShadow: isSelected
                  ? `0 0 0 3px #f8e196, 0 0 14px #f8e196`
                  : isSwapTarget
                  ? "0 0 0 3px #facc15, 0 0 14px #facc15"
                  : isSelectable
                  ? `0 0 0 2.5px #ffffff, 0 0 10px ${hi}`
                  : "0 2px 4px rgba(0,0,0,0.8)",
              }}
              className={`absolute left-0 top-0 h-[4.4%] w-[4.4%] min-h-[11px] min-w-[11px] max-h-[20px] max-w-[20px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/85 transition-shadow ${
                isInteractive
                  ? "pointer-events-auto cursor-pointer hover:scale-125 active:scale-95"
                  : "pointer-events-none"
              } ${isJustEaten ? "animate-marble-eaten" : ""}`}
            />
          </div>
        );
      })}
    </div>
  );
}

export const JackarooBoard = memo(JackarooBoardComponent);
