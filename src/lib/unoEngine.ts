import type { UnoCard, UnoCardValue, UnoColor } from "@/types/game";

export const UNO_COLORS: readonly UnoColor[] = [
  "red",
  "blue",
  "green",
  "yellow",
] as const;

export const UNO_COLOR_LABELS: Record<UnoColor, string> = {
  red: "أحمر",
  blue: "أزرق",
  green: "أخضر",
  yellow: "أصفر",
};

export const UNO_COLOR_HEX: Record<UnoColor, string> = {
  red: "#ef4444",
  blue: "#3b82f6",
  green: "#22c55e",
  yellow: "#eab308",
};

/**
 * Draw-Only Stacking: ONLY +2 (draw2) and +4 (draw4) can be stacked on pendingDraw > 0.
 * Skip (Stop) and Reverse NEVER stack on a pending draw penalty.
 */
export function isUnoDrawCard(card: UnoCard): boolean {
  return card.value === "draw2" || card.value === "draw4";
}

export function isWildCard(card: UnoCard): boolean {
  return card.color === "wild" || card.value === "wild" || card.value === "draw4";
}

export function shuffleCards<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createShuffledUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;
  const nextId = () => `u_${Date.now().toString(36)}_${seq++}`;

  const numbers: UnoCardValue[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const actions: UnoCardValue[] = ["skip", "reverse", "draw2"];

  for (const color of UNO_COLORS) {
    deck.push({ id: nextId(), color, value: "0" });
    for (const num of numbers) {
      deck.push({ id: nextId(), color, value: num });
      deck.push({ id: nextId(), color, value: num });
    }
    for (const act of actions) {
      deck.push({ id: nextId(), color, value: act });
      deck.push({ id: nextId(), color, value: act });
    }
  }

  for (let i = 0; i < 4; i++) {
    deck.push({ id: nextId(), color: "wild", value: "wild" });
    deck.push({ id: nextId(), color: "wild", value: "draw4" });
  }

  return shuffleCards(deck);
}

export function advanceTurnIndex(
  currentIndex: number,
  steps: number,
  direction: 1 | -1,
  playerCount: number
): number {
  if (playerCount <= 1) return 0;
  return (
    (((currentIndex + steps * direction) % playerCount) + playerCount) %
    playerCount
  );
}

export function canPlayUnoCard(params: {
  card: UnoCard;
  discardTop: UnoCard | null;
  activeColor: UnoColor;
  pendingDraw: number;
  drawnPlayableCardId: string | null;
}): boolean {
  const { card, discardTop, activeColor, pendingDraw, drawnPlayableCardId } =
    params;

  if (!discardTop) return true;

  // If player just drew a playable card during normal play, only that card can be played
  if (drawnPlayableCardId && pendingDraw === 0) {
    return card.id === drawnPlayableCardId;
  }

  // Strict Draw-Only Stacking: when pendingDraw > 0, ONLY +2 or +4 may be stacked!
  // Skip (Stop) and Reverse are strictly disallowed on pendingDraw > 0.
  if (pendingDraw > 0) {
    return isUnoDrawCard(card);
  }

  // Normal play (pendingDraw === 0)
  if (isWildCard(card)) return true;
  if (card.color === activeColor) return true;
  if (card.value === discardTop.value) return true;
  return false;
}

/**
 * Draws `count` cards from drawPile, automatically reshuffling buriedDiscard
 * (or generating a fresh supplemental deck if all cards are in players' hands).
 */
export function drawFromDeck(
  drawPile: UnoCard[],
  buriedDiscard: UnoCard[],
  count: number
): {
  drawn: UnoCard[];
  nextDrawPile: UnoCard[];
  nextBuriedDiscard: UnoCard[];
} {
  let pile = [...drawPile];
  let buried = [...buriedDiscard];
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (pile.length === 0) {
      if (buried.length > 0) {
        pile = shuffleCards(buried);
        buried = [];
      } else {
        pile = createShuffledUnoDeck();
      }
    }
    const card = pile.pop();
    if (card) drawn.push(card);
  }

  return {
    drawn,
    nextDrawPile: pile,
    nextBuriedDiscard: buried,
  };
}

export function getUnoCardDisplay(card: UnoCard): {
  symbol: string;
  label: string;
} {
  switch (card.value) {
    case "skip":
      return { symbol: "⊘", label: "Stop" };
    case "reverse":
      return { symbol: "⇄", label: "عكس" };
    case "draw2":
      return { symbol: "+2", label: "اسحب 2" };
    case "wild":
      return { symbol: "✦", label: "لون" };
    case "draw4":
      return { symbol: "+4", label: "اسحب 4" };
    default:
      return { symbol: card.value, label: card.value };
  }
}
