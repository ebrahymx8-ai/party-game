"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Crown,
  Flame,
  Gamepad2,
  RotateCcw,
  RotateCw,
  Settings2,
  SkipForward,
  Swords,
  Trophy,
  X,
} from "lucide-react";
import {
  canPlayUnoCard,
  isWildCard,
  UNO_COLOR_HEX,
  UNO_COLOR_LABELS,
  UNO_COLORS,
} from "@/lib/unoEngine";
import { UnoCardView, UnoDrawPileButton } from "@/components/room/UnoCardView";
import type { Player, UnoCard, UnoColor, UnoState } from "@/types/game";

interface UnoTopBarProps {
  state: UnoState;
  players: Record<string, Player>;
  myId: string;
}

export function UnoTopBar({ state, players, myId }: UnoTopBarProps) {
  const currentTurnPlayerId = state.playerOrder[state.currentTurnIndex];
  const currentTurnPlayer = currentTurnPlayerId
    ? players[currentTurnPlayerId]
    : null;
  const isMyTurn = currentTurnPlayerId === myId;
  const colorHex = UNO_COLOR_HEX[state.activeColor];
  const colorLabel = UNO_COLOR_LABELS[state.activeColor];

  return (
    <section className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3 py-1.5 sm:px-4 sm:py-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* Turn + Active Color + Direction */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span
            className={`rounded-xl px-2.5 py-0.5 text-xs font-black ${
              isMyTurn
                ? "bg-theme-gradient text-[var(--accent-fg)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
            }`}
          >
            {isMyTurn
              ? "⚡ دورك الآن!"
              : `دور: ${currentTurnPlayer?.name ?? "..."}`}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--text-primary)]">
            <span
              className="h-3 w-3 rounded-full ring-1 ring-white/50"
              style={{ backgroundColor: colorHex }}
            />
            <span>{colorLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
            {state.direction === 1 ? (
              <>
                <RotateCw className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span className="hidden sm:inline">مع العقارب</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span className="hidden sm:inline">عكس الاتجاه</span>
              </>
            )}
          </span>

          {state.rules.openWeaponStacking && (
            <span className="hidden items-center gap-1 rounded-xl bg-[var(--accent-soft-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-text)] md:inline-flex">
              <Swords className="h-3 w-3" />
              <span>تكديس مفتوح</span>
            </span>
          )}
        </div>

        {/* Pending Draw Penalty Badge or Last Action */}
        <div className="flex items-center gap-2">
          {state.pendingDraw > 0 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-0.5 text-xs font-black text-white">
              <Flame className="h-3.5 w-3.5" />
              <span>سحب متراكم: +{state.pendingDraw}</span>
            </span>
          )}
          {state.lastActionText && (
            <span className="hidden max-w-[260px] truncate text-[11px] font-bold text-[var(--text-muted)] lg:inline">
              {state.lastActionText}
            </span>
          )}
        </div>
      </div>

      {state.lastActionText && (
        <p className="mt-1 truncate text-center text-[11px] font-bold text-[var(--text-muted)] lg:hidden">
          {state.lastActionText}
        </p>
      )}
    </section>
  );
}

interface UnoTableAndHandProps {
  state: UnoState;
  myHand: UnoCard[];
  myId: string;
  players: Record<string, Player>;
  onPlayCard: (cardId: string, chosenColor?: UnoColor) => Promise<void>;
  onDrawCards: () => Promise<void>;
  onPassAfterDraw: () => Promise<void>;
  onCallUno: () => Promise<void>;
  onCatchUno: () => Promise<void>;
}

export function UnoTableAndHand({
  state,
  myHand,
  myId,
  players,
  onPlayCard,
  onDrawCards,
  onPassAfterDraw,
  onCallUno,
  onCatchUno,
}: UnoTableAndHandProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);

  const currentTurnPlayerId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnPlayerId === myId;

  const playableCardIds = useMemo(() => {
    if (!isMyTurn) return new Set<string>();
    const set = new Set<string>();
    for (const card of myHand) {
      if (
        canPlayUnoCard({
          card,
          discardTop: state.discardTop,
          activeColor: state.activeColor,
          pendingDraw: state.pendingDraw,
          rules: state.rules,
          drawnPlayableCardId: state.drawnPlayableCardId,
        })
      ) {
        set.add(card.id);
      }
    }
    return set;
  }, [
    isMyTurn,
    myHand,
    state.discardTop,
    state.activeColor,
    state.pendingDraw,
    state.rules,
    state.drawnPlayableCardId,
  ]);

  const canCallUno =
    myHand.length > 0 &&
    myHand.length <= 2 &&
    !state.unoSafePlayerIds.includes(myId);

  const canCatchSomeone =
    Boolean(state.unoVulnerablePlayerId) &&
    state.unoVulnerablePlayerId !== myId;

  const vulnerablePlayerName = state.unoVulnerablePlayerId
    ? players[state.unoVulnerablePlayerId]?.name ?? "اللاعب"
    : "";

  const canDraw = isMyTurn && !state.drawnPlayableCardId;
  const canPass = isMyTurn && Boolean(state.drawnPlayableCardId);

  const handleCardTap = async (card: UnoCard) => {
    if (!isMyTurn || isBusy || !playableCardIds.has(card.id)) return;
    if (isWildCard(card)) {
      setPendingWildCard(card);
      return;
    }
    setIsBusy(true);
    try {
      await onPlayCard(card.id);
    } finally {
      setIsBusy(false);
    }
  };

  const handlePickWildColor = async (color: UnoColor) => {
    if (!pendingWildCard) return;
    const cardId = pendingWildCard.id;
    setPendingWildCard(null);
    setIsBusy(true);
    try {
      await onPlayCard(cardId, color);
    } finally {
      setIsBusy(false);
    }
  };

  const runBusy = async (fn: () => Promise<void>) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await fn();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <section className="shrink-0 space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-2 sm:p-2.5">
        {/* Center Piles + Quick Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Draw & Discard Piles */}
          <div className="flex items-center gap-2.5">
            <UnoDrawPileButton
              drawPileCount={state.drawPileCount}
              pendingDraw={state.pendingDraw}
              canDraw={canDraw}
              isBusy={isBusy}
              onDraw={() => void runBusy(onDrawCards)}
            />

            <div className="relative flex flex-col items-center">
              <div
                className="rounded-2xl p-0.5"
                style={{
                  border: `2px solid ${UNO_COLOR_HEX[state.activeColor]}`,
                }}
              >
                {state.discardTop ? (
                  <UnoCardView card={state.discardTop} size="sm" />
                ) : (
                  <div className="flex h-[78px] w-[54px] items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-muted)]">
                    UNO
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Side: Contextual Hint + UNO / Catch / Pass Buttons */}
          <div className="flex flex-1 flex-col items-end gap-1.5">
            {isMyTurn && state.pendingDraw > 0 && (
              <p className="text-left text-[11px] font-extrabold text-rose-500">
                {state.rules.openWeaponStacking
                  ? `رد بأي سلاح (+4 / +2 / ⊘ / ⇄) أو اسحب +${state.pendingDraw}`
                  : `كدّس نفس السلاح أو اضغط اسحب الكل (+${state.pendingDraw})`}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {canPass && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onPassAfterDraw)}
                  className="flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-control)] px-3 py-2 text-xs font-extrabold text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] disabled:opacity-50"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>تمرير الدور</span>
                </button>
              )}

              {canCallUno && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onCallUno)}
                  className="bg-theme-gradient flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-black text-[var(--accent-fg)] shadow-md active:scale-95 disabled:opacity-50"
                >
                  <Flame className="h-4 w-4" />
                  <span>UNO!</span>
                </button>
              )}

              {canCatchSomeone && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runBusy(onCatchUno)}
                  className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-black text-white shadow-md hover:bg-rose-500 active:scale-95 disabled:opacity-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>اعتراض على {vulnerablePlayerName} (+2)</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Private Player Hand (Scrollable Horizontal Strip) */}
        <div className="border-t border-[var(--border-subtle)] pt-1.5">
          <div className="mb-1 flex items-center justify-between px-0.5 text-[11px] font-bold text-[var(--text-muted)]">
            <span>أوراقك الخاصة ({myHand.length})</span>
            {isMyTurn && (
              <span className="text-[var(--accent-text)]">
                {playableCardIds.size > 0
                  ? `${playableCardIds.size} أوراق صالحة للعب`
                  : "لا توجد ورقة صالحة — اسحب من الكومة"}
              </span>
            )}
          </div>

          <div className="flex items-end gap-1.5 overflow-x-auto pb-1 pt-2.5 sm:gap-2">
            {myHand.length === 0 ? (
              <p className="w-full py-3 text-center text-xs font-bold text-[var(--text-muted)]">
                لا توجد أوراق في يدك
              </p>
            ) : (
              myHand.map((card) => {
                const isPlayable = playableCardIds.has(card.id);
                return (
                  <UnoCardView
                    key={card.id}
                    card={card}
                    size="sm"
                    playable={isPlayable}
                    disabled={!isMyTurn || !isPlayable || isBusy}
                    highlighted={state.drawnPlayableCardId === card.id}
                    onClick={() => void handleCardTap(card)}
                  />
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Wild / Draw4 Color Picker Modal */}
      {pendingWildCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] px-4">
          <div className="animate-pop-in w-full max-w-xs rounded-3xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] p-5 text-center shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-black text-[var(--text-primary)]">
                اختر اللون الجديد
              </h3>
              <button
                type="button"
                onClick={() => setPendingWildCard(null)}
                className="rounded-lg bg-[var(--bg-control)] p-1 text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {UNO_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => void handlePickWildColor(color)}
                  style={{ backgroundColor: UNO_COLOR_HEX[color] }}
                  className={`rounded-2xl py-4 text-base font-black shadow-md transition active:scale-95 ${
                    color === "yellow" ? "text-slate-950" : "text-white"
                  }`}
                >
                  {UNO_COLOR_LABELS[color]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface UnoRoundResultOverlayProps {
  state: UnoState;
  players: Player[];
  isHost: boolean;
  onNewRound: () => Promise<void>;
  onOpenGameSwitcher: () => void;
  onReturnToLobby: () => Promise<void>;
}

const RANK_MEDALS = ["🥇", "🥈", "🥉", "4️⃣"];

export function UnoRoundResultOverlay({
  state,
  players,
  isHost,
  onNewRound,
  onOpenGameSwitcher,
  onReturnToLobby,
}: UnoRoundResultOverlayProps) {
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
          <p className="mt-2 text-xs font-bold text-[var(--accent-text)]">
            🃏 أونو • الجولة {state.roundNumber}
          </p>
          <h2 className="mt-1 text-2xl font-black text-[var(--text-primary)]">
            🏆 الفائز: {state.winnerName ?? "اللاعب"}!
          </h2>
          <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">
            وصل إلى 0 أوراق وحصل على +1 نقطة!
          </p>
        </div>

        <div className="space-y-3 p-5">
          <div className="space-y-2">
            {sorted.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                  p.id === state.winnerId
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
