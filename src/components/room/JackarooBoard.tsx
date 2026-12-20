"use client";

import { memo, useMemo } from "react";
import {
  getBaseHolePoint,
  getMarblePoint,
  getSafeHolePoint,
  getSeatHomeEntry,
  getSeatStartHole,
  getTrackHolePoint,
  rotateBoardPoint,
  SAFE_LENGTH,
  SEAT_COLOR_HEX,
  SEAT_COLORS,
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
  // Precompute all static board holes rotated for the local viewer
  const boardHoles = useMemo(() => {
    const startHoleColor = new Map<number, string>();
    const entryHoleColor = new Map<number, string>();
    for (let seat = 0; seat < 4; seat++) {
      const hex = SEAT_COLOR_HEX[SEAT_COLORS[seat]];
      startHoleColor.set(getSeatStartHole(seat), hex);
      entryHoleColor.set(getSeatHomeEntry(seat), hex);
    }

    const track = Array.from({ length: TRACK_LENGTH }, (_, idx) => {
      const pt = rotateBoardPoint(getTrackHolePoint(idx), viewRotation);
      return {
        idx,
        x: pt.x,
        y: pt.y,
        startColor: startHoleColor.get(idx) ?? null,
        entryColor: entryHoleColor.get(idx) ?? null,
      };
    });

    const safes: Array<{
      key: string;
      x: number;
      y: number;
      color: string;
    }> = [];
    const bases: Array<{
      key: string;
      x: number;
      y: number;
      color: string;
    }> = [];

    for (let seat = 0; seat < 4; seat++) {
      const hex = SEAT_COLOR_HEX[SEAT_COLORS[seat]];
      for (let pos = 0; pos < SAFE_LENGTH; pos++) {
        const sPt = rotateBoardPoint(getSafeHolePoint(seat, pos), viewRotation);
        safes.push({ key: `s_${seat}_${pos}`, x: sPt.x, y: sPt.y, color: hex });

        const bPt = rotateBoardPoint(getBaseHolePoint(seat, pos), viewRotation);
        bases.push({ key: `b_${seat}_${pos}`, x: bPt.x, y: bPt.y, color: hex });
      }
    }

    return { track, safes, bases };
  }, [viewRotation]);

  return (
    <div className="relative aspect-square h-full max-h-full w-auto max-w-full overflow-hidden rounded-[26px] border-[3px] border-[#a97242] bg-gradient-to-br from-[#734729] via-[#59351e] to-[#3f2412] shadow-xl sm:rounded-[34px]">
      {/* Decorative inner wooden inlay border */}
      <div className="pointer-events-none absolute inset-1.5 rounded-[20px] border border-[#c68d58]/35 sm:rounded-[28px]" />

      {/* SVG Board Track, Holes & Colored Home/Safe Lanes */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Subtle engraved track outline */}
        <rect
          x="9"
          y="9"
          width="82"
          height="82"
          rx="10"
          fill="none"
          stroke="#d7a36e"
          strokeOpacity="0.22"
          strokeWidth="0.9"
        />

        {/* Subtle safe-lane connectors toward center */}
        <line x1="50" y1="91" x2="50" y2="63.5" stroke="#d7a36e" strokeOpacity="0.24" strokeWidth="1.2" />
        <line x1="9" y1="50" x2="36.5" y2="50" stroke="#d7a36e" strokeOpacity="0.24" strokeWidth="1.2" />
        <line x1="50" y1="9" x2="50" y2="36.5" stroke="#d7a36e" strokeOpacity="0.24" strokeWidth="1.2" />
        <line x1="91" y1="50" x2="63.5" y2="50" stroke="#d7a36e" strokeOpacity="0.24" strokeWidth="1.2" />

        {/* Outer Track Holes (56) */}
        {boardHoles.track.map((h) => (
          <g key={`t_${h.idx}`}>
            <circle
              cx={h.x}
              cy={h.y}
              r={h.startColor ? 2.15 : 1.75}
              fill="#271408"
              stroke={h.startColor ?? h.entryColor ?? "#b5804f"}
              strokeWidth={h.startColor || h.entryColor ? 0.75 : 0.4}
            />
          </g>
        ))}

        {/* Safe Zone Goal Holes (4 × 4) */}
        {boardHoles.safes.map((h) => (
          <circle
            key={h.key}
            cx={h.x}
            cy={h.y}
            r={2.05}
            fill="#231207"
            stroke={h.color}
            strokeWidth={0.85}
          />
        ))}

        {/* Base Home Holes (4 × 4) */}
        {boardHoles.bases.map((h) => (
          <circle
            key={h.key}
            cx={h.x}
            cy={h.y}
            r={2.1}
            fill="#231207"
            stroke={h.color}
            strokeWidth={0.8}
            strokeOpacity="0.85"
          />
        ))}
      </svg>

      {/* Center Draw & Discard Piles right in the heart of the wooden board */}
      <div className="pointer-events-none absolute inset-[35%] z-10 flex items-center justify-center gap-1.5 sm:gap-2">
        <div
          ref={onDrawPileRef}
          className="relative flex flex-col items-center"
        >
          <JibhaCardBack
            size="xs"
            className="h-[46px] w-[34px] rounded-lg border sm:h-[56px] sm:w-[40px]"
          />
          <span className="mt-0.5 rounded-full bg-slate-950/85 px-1.5 py-0.5 font-mono text-[9px] font-black text-amber-300">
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
            <div className="flex h-[52px] w-[38px] items-center justify-center rounded-lg border border-dashed border-[#c68d58]/60 bg-black/25 text-[9px] font-bold text-[#e5be93]">
              الرمي
            </div>
          )}
        </div>
      </div>

      {/* 16 GPU-Animated Marbles (pure CSS transform: translate3d, smooth glide & swap!) */}
      {marbles.map((marble) => {
        const pt = getMarblePoint(marble, viewRotation);
        const isSelectable = selectableMarbleIds.has(marble.id);
        const isSelected = selectedMarbleId === marble.id;
        const isSwapTarget = targetMarbleIds.has(marble.id);
        const isInteractive = isSelectable || isSwapTarget;
        const isJustEaten = eatenMarbleId === marble.id && Boolean(eatenEventId);
        const hex = SEAT_COLOR_HEX[marble.color];

        return (
          <div
            key={marble.id}
            style={{
              transform: `translate3d(${pt.x}%, ${pt.y}%, 0)`,
              transition: "transform 440ms cubic-bezier(0.22, 1, 0.36, 1)",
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
                background: `radial-gradient(circle at 32% 30%, #ffffff 0%, ${hex} 38%, #0f172a 130%)`,
                boxShadow: isSelected
                  ? `0 0 0 3px #ffffff, 0 0 12px ${hex}`
                  : isSwapTarget
                  ? "0 0 0 3px #facc15, 0 0 12px #facc15"
                  : isSelectable
                  ? `0 0 0 2.5px #ffffff, 0 2px 6px rgba(0,0,0,0.6)`
                  : "0 2px 4px rgba(0,0,0,0.65)",
              }}
              className={`absolute left-0 top-0 h-[5.2%] w-[5.2%] min-h-[12px] min-w-[12px] max-h-[22px] max-w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 transition-shadow ${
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
