"use client";

import { memo } from "react";
import type { JackarooCard, JackarooRank, JackarooSuit } from "@/types/game";

const SUIT_SYMBOLS: Record<JackarooSuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  joker: "🃏",
};

function getRankHint(rank: JackarooRank): string | null {
  switch (rank) {
    case "K":
      return "إخراج/13";
    case "A":
      return "إخراج/1";
    case "J":
      return "تبديل";
    case "4":
      return "خلف 4";
    case "7":
      return "تقسيم";
    case "JOKER":
      return "جوكر";
    default:
      return null;
  }
}

interface JackarooCardViewProps {
  card: JackarooCard;
  size?: "xs" | "sm" | "md";
  selected?: boolean;
  playable?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

function JackarooCardViewComponent({
  card,
  size = "sm",
  selected = false,
  playable = false,
  disabled = false,
  onClick,
}: JackarooCardViewProps) {
  const isRed = card.suit === "hearts" || card.suit === "diamonds";
  const isJoker = card.rank === "JOKER";
  const suitSymbol = SUIT_SYMBOLS[card.suit];
  const hint = getRankHint(card.rank);

  const dims =
    size === "xs"
      ? "h-[52px] w-[38px] rounded-lg"
      : size === "md"
      ? "h-[82px] w-[58px] rounded-xl sm:h-[92px] sm:w-[66px]"
      : "h-[74px] w-[54px] rounded-xl sm:h-[84px] sm:w-[62px]";

  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      disabled={onClick ? disabled : undefined}
      onClick={onClick}
      className={`relative flex shrink-0 select-none flex-col items-center justify-center overflow-hidden border-2 p-1 shadow-md transition-transform ${dims} ${
        isJoker
          ? "border-amber-300 bg-gradient-to-br from-purple-700 via-fuchsia-700 to-amber-500 text-white"
          : "border-slate-300 bg-gradient-to-b from-white to-slate-100"
      } ${
        !isJoker ? (isRed ? "text-red-600" : "text-slate-900") : ""
      } ${
        selected
          ? "-translate-y-2.5 border-[var(--accent-mid)] ring-2 ring-[var(--accent-mid)]"
          : onClick && playable && !disabled
          ? "cursor-pointer -translate-y-1 hover:-translate-y-2 active:scale-95"
          : onClick && disabled
          ? "cursor-not-allowed opacity-50"
          : ""
      }`}
    >
      {/* Top-right rank + suit */}
      <span
        dir="ltr"
        className="pointer-events-none absolute right-1 top-0.5 text-[10px] font-black leading-none"
      >
        {isJoker ? "★" : `${card.rank}${suitSymbol}`}
      </span>

      {/* Center Rank / Symbol */}
      <span
        dir="ltr"
        className={`font-black leading-none ${
          size === "xs"
            ? "text-sm"
            : isJoker
            ? "text-xl sm:text-2xl"
            : "text-xl sm:text-2xl"
        }`}
      >
        {isJoker ? "🃏" : card.rank}
      </span>

      {/* Micro Arabic Hint */}
      {size !== "xs" && hint && (
        <span
          className={`mt-0.5 rounded px-1 py-0.5 text-[8px] font-black leading-none ${
            isJoker
              ? "bg-black/30 text-amber-200"
              : "bg-slate-900/10 text-slate-700"
          }`}
        >
          {hint}
        </span>
      )}

      {/* Bottom-left suit */}
      {size !== "xs" && (
        <span className="pointer-events-none absolute bottom-0.5 left-1 text-[10px] font-black leading-none">
          {suitSymbol}
        </span>
      )}
    </Tag>
  );
}

export const JackarooCardView = memo(JackarooCardViewComponent);
