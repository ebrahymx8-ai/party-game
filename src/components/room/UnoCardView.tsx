"use client";

import { memo } from "react";
import { getUnoCardDisplay } from "@/lib/unoEngine";
import type { UnoCard, UnoColor } from "@/types/game";

const CARD_BG_CLASSES: Record<UnoColor, string> = {
  red: "bg-gradient-to-br from-red-500 to-red-700 text-white",
  blue: "bg-gradient-to-br from-blue-500 to-blue-700 text-white",
  green: "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white",
  yellow: "bg-gradient-to-br from-yellow-300 to-amber-500 text-slate-950",
};

interface UnoCardViewProps {
  card: UnoCard;
  size?: "sm" | "md";
  playable?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  onClick?: () => void;
}

function UnoCardViewComponent({
  card,
  size = "sm",
  playable = false,
  disabled = false,
  highlighted = false,
  onClick,
}: UnoCardViewProps) {
  const { symbol } = getUnoCardDisplay(card);
  const isWild = card.color === "wild";

  const sizeClass =
    size === "md"
      ? "h-[86px] w-[60px] rounded-xl sm:h-[100px] sm:w-[70px]"
      : "h-[78px] w-[54px] rounded-xl sm:h-[92px] sm:w-[64px]";

  const centerTextClass =
    size === "md" ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl";

  const bgClass = isWild
    ? "bg-gradient-to-br from-slate-800 via-slate-900 to-black text-white"
    : CARD_BG_CLASSES[card.color as UnoColor];

  const InteractiveTag = onClick ? "button" : "div";

  return (
    <InteractiveTag
      type={onClick ? "button" : undefined}
      disabled={onClick ? disabled : undefined}
      onClick={onClick}
      className={`relative flex shrink-0 select-none flex-col items-center justify-center overflow-hidden border-2 border-white/90 p-1 shadow-md transition-transform ${sizeClass} ${bgClass} ${
        onClick && playable && !disabled
          ? "cursor-pointer -translate-y-1.5 ring-2 ring-[var(--accent-mid)] hover:-translate-y-2.5 active:scale-95"
          : onClick && disabled
          ? "cursor-not-allowed opacity-50"
          : ""
      } ${highlighted ? "ring-2 ring-white" : ""}`}
    >
      {/* Wild 4-color inner quadrant emblem */}
      {isWild && (
        <div className="pointer-events-none absolute inset-1.5 grid grid-cols-2 grid-rows-2 overflow-hidden rounded-lg opacity-35">
          <span className="bg-red-500" />
          <span className="bg-blue-500" />
          <span className="bg-yellow-400" />
          <span className="bg-emerald-500" />
        </div>
      )}

      {/* Subtle inner diagonal oval */}
      <div className="pointer-events-none absolute inset-x-1 inset-y-2.5 -rotate-12 rounded-full border border-white/25 bg-white/10" />

      {/* Top-right corner mini symbol */}
      <span className="pointer-events-none absolute right-1 top-0.5 text-[10px] font-black leading-none">
        {symbol}
      </span>

      {/* Center bold symbol */}
      <span
        dir="ltr"
        className={`relative z-10 font-black leading-none tracking-tight drop-shadow-xs ${centerTextClass}`}
      >
        {symbol}
      </span>

      {/* Bottom-left corner mini symbol */}
      <span className="pointer-events-none absolute bottom-0.5 left-1 text-[10px] font-black leading-none">
        {symbol}
      </span>
    </InteractiveTag>
  );
}

export const UnoCardView = memo(UnoCardViewComponent);

interface UnoDrawPileButtonProps {
  drawPileCount: number;
  pendingDraw: number;
  canDraw: boolean;
  isBusy: boolean;
  onDraw: () => void;
}

export function UnoDrawPileButton({
  drawPileCount,
  pendingDraw,
  canDraw,
  isBusy,
  onDraw,
}: UnoDrawPileButtonProps) {
  const isPenalty = pendingDraw > 0;

  return (
    <button
      type="button"
      disabled={!canDraw || isBusy}
      onClick={onDraw}
      className={`relative flex h-[78px] w-[62px] shrink-0 flex-col items-center justify-center rounded-xl border-2 px-1 text-center transition sm:h-[92px] sm:w-[74px] ${
        isPenalty && canDraw
          ? "border-rose-300 bg-gradient-to-br from-rose-500 to-red-700 text-white shadow-lg active:scale-95"
          : canDraw
          ? "border-[var(--accent-mid)] bg-slate-900 text-white shadow-md hover:border-white active:scale-95"
          : "cursor-not-allowed border-slate-700 bg-slate-900/75 text-slate-400 opacity-65"
      }`}
    >
      <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-black">
        {isPenalty ? `+${pendingDraw}` : drawPileCount}
      </span>
      <span className="mt-1 text-[11px] font-black leading-tight sm:text-xs">
        {isPenalty ? "اسحب الكل" : "اسحب ورقة"}
      </span>
    </button>
  );
}
