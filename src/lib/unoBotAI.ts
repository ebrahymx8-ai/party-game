import {
  advanceTurnIndex,
  canPlayUnoCard,
  isUnoDrawCard,
  isWildCard,
  UNO_COLORS,
} from "@/lib/unoEngine";
import type { UnoCard, UnoColor, UnoState } from "@/types/game";

export type BotUnoDecision =
  | { type: "play"; card: UnoCard; chosenColor?: UnoColor }
  | { type: "draw" }
  | { type: "pass" };

export function getBotThinkDelayMs(): number {
  return 900 + Math.floor(Math.random() * 601); // 900ms - 1500ms
}

/**
 * 85% chance the bot remembers to call UNO! when dropping to 1 card,
 * leaving a realistic 15% chance for human players to catch & challenge (+2).
 */
export function shouldBotCallUno(): boolean {
  return Math.random() < 0.85;
}

function getNextPlayerCardCount(gameState: UnoState): number {
  const n = gameState.playerOrder.length;
  if (n <= 1) return 99;
  const nextIdx = advanceTurnIndex(
    gameState.currentTurnIndex,
    1,
    gameState.direction,
    n
  );
  const nextPlayerId = gameState.playerOrder[nextIdx];
  return gameState.handCounts[nextPlayerId] ?? 99;
}

/**
 * Smart color selection for Wild / Draw4:
 * Picks the color with the highest count in hand, with a strong preference
 * for colors where the bot also holds a Draw2 or Skip card.
 */
export function chooseBestColor(
  hand: UnoCard[],
  excludeCardId?: string
): UnoColor {
  const remaining = excludeCardId
    ? hand.filter((c) => c.id !== excludeCardId)
    : hand;

  let bestColor: UnoColor = UNO_COLORS[0];
  let bestScore = -1;

  for (const color of UNO_COLORS) {
    let score = 0;
    for (const card of remaining) {
      if (card.color === color) {
        score += 2;
        if (card.value === "draw2" || card.value === "skip") {
          score += 1.5;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestColor = color;
    }
  }

  return bestColor;
}

/**
 * Heuristic move scorer for normal UNO play (pendingDraw === 0).
 * Higher score = better tactical play.
 */
export function scoreMove(
  card: UnoCard,
  gameState: UnoState,
  hand: UnoCard[]
): number {
  const remaining = hand.filter((c) => c.id !== card.id);
  const nextPlayerCards = getNextPlayerCardCount(gameState);
  const nextPlayerThreat = nextPlayerCards <= 2;

  // Count how many remaining cards the bot holds of each color
  const colorCounts: Record<UnoColor, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
  };
  for (const c of remaining) {
    if (c.color !== "wild") {
      colorCounts[c.color] += 1;
    }
  }

  let score = 0;

  // 1) Base card priority: preserve Wild & Draw4 when regular cards can be played
  if (card.value === "draw4") {
    score += 10;
  } else if (card.value === "wild") {
    score += 16;
  } else if (card.value === "draw2") {
    score += 46;
  } else if (card.value === "skip" || card.value === "reverse") {
    score += 44;
  } else {
    const numVal = Number.parseInt(card.value, 10);
    score += 42 + (Number.isNaN(numVal) ? 0 : numVal * 0.6);
  }

  // 2) Hit the leader: when the next player has <= 2 cards, prioritize attack/disrupt cards
  if (nextPlayerThreat) {
    if (card.value === "draw4") score += 78;
    else if (card.value === "draw2") score += 72;
    else if (card.value === "skip") score += 64;
    else if (card.value === "reverse") score += 56;
  }

  // 3) Color unification: prefer playing cards matching the most abundant color in hand
  if (card.color !== "wild") {
    score += colorCounts[card.color] * 9;

    // Bonus if the bot can keep momentum in its strongest color
    const maxColorCount = Math.max(...Object.values(colorCounts));
    if (colorCounts[card.color] === maxColorCount && maxColorCount > 0) {
      score += 8;
    }
  }

  // 4) Endgame setup: when 2 cards left, favor a move whose resulting color matches the final card
  if (remaining.length === 1) {
    const finalCard = remaining[0];
    if (
      finalCard.color === "wild" ||
      (card.color !== "wild" && finalCard.color === card.color) ||
      finalCard.value === card.value
    ) {
      score += 18;
    }
  }

  return score;
}

/**
 * Chooses the optimal UNO decision for a Smart AI Bot.
 */
export function decideBotUnoMove(
  gameState: UnoState,
  hand: UnoCard[]
): BotUnoDecision {
  const legalCards = hand.filter((card) =>
    canPlayUnoCard({
      card,
      discardTop: gameState.discardTop,
      activeColor: gameState.activeColor,
      pendingDraw: gameState.pendingDraw,
      drawnPlayableCardId: gameState.drawnPlayableCardId,
    })
  );

  // Case 1: Under active draw penalty (pendingDraw > 0) — strict Draw-Only Stacking (+2 / +4 only!)
  if (gameState.pendingDraw > 0) {
    const draw2Cards = legalCards.filter(
      (c) => isUnoDrawCard(c) && c.value === "draw2"
    );
    const draw4Cards = legalCards.filter(
      (c) => isUnoDrawCard(c) && c.value === "draw4"
    );

    if (draw2Cards.length === 0 && draw4Cards.length === 0) {
      return { type: "draw" };
    }

    const nextPlayerCards = getNextPlayerCardCount(gameState);

    // If BOTH draw2 and draw4 exist: save draw4 unless next player has <= 2 cards!
    if (draw2Cards.length > 0 && draw4Cards.length > 0) {
      if (nextPlayerCards <= 2) {
        const chosen = draw4Cards[0];
        return {
          type: "play",
          card: chosen,
          chosenColor: chooseBestColor(hand, chosen.id),
        };
      }
      // Prefer draw2 whose color matches the bot's strongest remaining color
      const bestDraw2 = [...draw2Cards].sort(
        (a, b) => scoreMove(b, gameState, hand) - scoreMove(a, gameState, hand)
      )[0];
      return { type: "play", card: bestDraw2 };
    }

    if (draw2Cards.length > 0) {
      const bestDraw2 = [...draw2Cards].sort(
        (a, b) => scoreMove(b, gameState, hand) - scoreMove(a, gameState, hand)
      )[0];
      return { type: "play", card: bestDraw2 };
    }

    const chosenDraw4 = draw4Cards[0];
    return {
      type: "play",
      card: chosenDraw4,
      chosenColor: chooseBestColor(hand, chosenDraw4.id),
    };
  }

  // Case 2: No playable card during normal play
  if (legalCards.length === 0) {
    if (gameState.drawnPlayableCardId) {
      return { type: "pass" };
    }
    return { type: "draw" };
  }

  // Case 3: Normal play — pick highest-scoring card via heuristic scoreMove()
  let bestCard = legalCards[0];
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const card of legalCards) {
    const s = scoreMove(card, gameState, hand);
    if (s > bestScore) {
      bestScore = s;
      bestCard = card;
    }
  }

  return {
    type: "play",
    card: bestCard,
    chosenColor: isWildCard(bestCard)
      ? chooseBestColor(hand, bestCard.id)
      : undefined,
  };
}
