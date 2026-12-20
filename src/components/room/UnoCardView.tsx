"use client";

import { memo } from "react";
import { GAME_NAME } from "@/lib/constants";
import { getUnoCardDisplay } from "@/lib/unoEngine";
import { BrandMark } from "@/components/BrandLogo";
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
      ? "h-[84px] w-[58px] rounded-xl sm:h-[96px] sm:w-[66px]"
      : "h-[74px] w-[52px] rounded-xl sm:h-[86px] sm:w-[60px]";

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
          ? "cursor-not-allowed opacity-45"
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
        className={`relative z-10 font-black leading-none tracking-tight ${centerTextClass}`}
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

/**
 * Branded "ديشن" card back — ZERO "UNO" text or logo anywhere on card backs!
 */
interface JibhaCardBackProps {
  size?: "xs" | "sm" | "md";
  className?: string;
}

function JibhaCardBackComponent({
  size = "sm",
  className = "",
}: JibhaCardBackProps) {
  const dims =
    size === "xs"
      ? "h-8 w-6 rounded-md border"
      : size === "md"
      ? "h-[84px] w-[58px] rounded-xl border-2 sm:h-[96px] sm:w-[66px]"
      : "h-[74px] w-[52px] rounded-xl border-2 sm:h-[86px] sm:w-[60px]";

  return (
    <div
      className={`relative flex shrink-0 select-none flex-col items-center justify-center overflow-hidden border-[var(--accent-mid)] bg-gradient-to-br from-[#1b1236] via-[#110c21] to-[#080d1c] text-center shadow-md ${dims} ${className}`}
    >
      {/* Subtle diagonal brand sheen */}
      <div className="pointer-events-none absolute inset-1 rounded-lg border border-[var(--accent-border)] opacity-60" />

      {size === "xs" ? (
        <div className="relative z-10 flex flex-col items-center justify-center">
          <BrandMark className="h-3.5 w-3.5" />
          <span className="font-display text-theme-gradient text-[6px] font-black leading-tight">
            {GAME_NAME}
          </span>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center gap-0.5 px-0.5">
          <BrandMark className="h-5 w-5 sm:h-6 sm:w-6" />
          <span className="font-display text-theme-gradient text-[11px] font-black leading-[1.3] sm:text-xs">
            {GAME_NAME}
          </span>
        </div>
      )}
    </div>
  );
}

export const JibhaCardBack = memo(JibhaCardBackComponent);

/**
 * Compact fan of hidden "ديشن" card backs displayed next to each opponent seat.
 */
interface OpponentCardFanProps {
  count: number;
  isUnoSafe?: boolean;
}

function OpponentCardFanComponent({
  count,
  isUnoSafe = false,
}: OpponentCardFanProps) {
  const visibleBacks = Math.min(4, Math.max(0, count));

  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-2 py-1">
      <div className="flex items-center">
        {Array.from({ length: visibleBacks }).map((_, idx) => (
          <div
            key={idx}
            className={idx > 0 ? "-mr-3" : ""}
            style={{ transform: `rotate(${(idx - (visibleBacks - 1) / 2) * 8}deg)` }}
          >
            <JibhaCardBack size="xs" />
          </div>
        ))}
      </div>
      <span
        className={`text-[11px] font-black leading-none ${
          count === 1
            ? "text-rose-500"
            : "text-[var(--accent-text)]"
        }`}
      >
        {count === 1 && isUnoSafe ? "UNO! (1)" : `${count}`}
      </span>
    </div>
  );
}

export const OpponentCardFan = memo(OpponentCardFanComponent);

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
      className={`group relative flex shrink-0 flex-col items-center transition ${
        canDraw
          ? "cursor-pointer hover:-translate-y-0.5 active:scale-95"
          : "cursor-not-allowed opacity-75"
      }`}
    >
      {/* Stacked deck depth layer */}
      <div className="pointer-events-none absolute -right-1 top-1 h-[84px] w-[58px] rounded-xl border border-[var(--accent-border)] bg-[#0c081a] sm:h-[96px] sm:w-[66px]" />

      {/* Top Jibha-branded card back */}
      <div
        className={`relative ${
          isPenalty && canDraw
            ? "rounded-xl ring-2 ring-rose-500"
            : canDraw
            ? "rounded-xl ring-2 ring-[var(--accent-mid)]"
            : ""
        }`}
      >
        <JibhaCardBack size="md" />

        {/* Remaining count pill */}
        <span className="absolute -left-1.5 -top-1.5 z-20 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-1.5 py-0.5 font-mono text-[10px] font-black text-[var(--text-primary)]">
          {drawPileCount}
        </span>

        {/* Action footer ribbon */}
        <span
          className={`absolute inset-x-1 bottom-1 z-20 rounded-md py-0.5 text-center text-[10px] font-black leading-none ${
            isPenalty && canDraw
              ? "bg-rose-600 text-white"
              : canDraw
              ? "bg-theme-gradient text-[var(--accent-fg)]"
              : "bg-slate-950/85 text-slate-300"
          }`}
        >
          {isPenalty ? `اسحب +${pendingDraw}` : "اسحب"}
        </span>
      </div>
    </button>
  );
}
