import type {
  JackarooCard,
  JackarooMarble,
  JackarooMode,
  JackarooRank,
  JackarooSeatColor,
  JackarooSuit,
} from "@/types/game";

/** 4 symmetric quadrants × 18 numbered holes (1..18) = 72 octagonal track holes */
export const QUADRANT_LENGTH = 18;
export const TRACK_LENGTH = 72;
export const SAFE_LENGTH = 4;
export const MARBLES_PER_SEAT = 4;

/** Glossy luxury marble palette: Blue, White/Silver, Brown, Green */
export const SEAT_COLORS: readonly JackarooSeatColor[] = [
  "blue",
  "silver",
  "brown",
  "green",
] as const;

export const SEAT_COLOR_HEX: Record<JackarooSeatColor, string> = {
  blue: "#2563eb",
  silver: "#e2e8f0",
  brown: "#a1622d",
  green: "#16a34a",
};

export const SEAT_COLOR_HIGHLIGHT: Record<JackarooSeatColor, string> = {
  blue: "#93c5fd",
  silver: "#ffffff",
  brown: "#e5b27a",
  green: "#86efac",
};

export const SEAT_COLOR_DARK: Record<JackarooSeatColor, string> = {
  blue: "#1e3a8a",
  silver: "#64748b",
  brown: "#451a03",
  green: "#14532d",
};

export const SEAT_COLOR_LABELS: Record<JackarooSeatColor, string> = {
  blue: "أزرق",
  silver: "أبيض / فضي",
  brown: "بني",
  green: "أخضر",
};

/** 4 playing-card suit emblems assigned to the 4 cardinal directions */
export const SEAT_SUITS: readonly { symbol: string; isRed: boolean }[] = [
  { symbol: "♠", isRed: false }, // Seat 0 (Bottom)
  { symbol: "♥", isRed: true },  // Seat 1 (Left)
  { symbol: "♣", isRed: false }, // Seat 2 (Top)
  { symbol: "♦", isRed: true },  // Seat 3 (Right)
] as const;

/** Safe zone entry sits at hole #5 (dead center of each cardinal edge: idx 4, 22, 40, 58) */
export function getSeatHomeEntry(seat: number): number {
  return (seat * QUADRANT_LENGTH + 4) % TRACK_LENGTH;
}

/** Base exit (Start) sits 2 holes clockwise past safe entry (hole #7: idx 6, 24, 42, 60) */
export function getSeatStartHole(seat: number): number {
  return (seat * QUADRANT_LENGTH + 6) % TRACK_LENGTH;
}

export function getPartnerSeat(seat: number): number {
  return (seat + 2) % 4;
}

export function isFriendlySeat(
  seatA: number,
  seatB: number,
  mode: JackarooMode
): boolean {
  if (seatA === seatB) return true;
  if (mode === "teams" && getPartnerSeat(seatA) === seatB) return true;
  return false;
}

export function isSeatFinished(
  marbles: JackarooMarble[],
  seat: number
): boolean {
  const mine = marbles.filter((m) => m.seat === seat);
  return (
    mine.length === MARBLES_PER_SEAT &&
    mine.every((m) => m.zone === "safe" && (m.safeSeat ?? m.seat) === seat)
  );
}

/**
 * In teams mode, once a player places all 4 of their own marbles into their safe zone,
 * they automatically control their partner's marbles until the team wins.
 */
export function getControlledSeat(
  marbles: JackarooMarble[],
  seat: number,
  mode: JackarooMode
): number {
  if (mode === "teams" && isSeatFinished(marbles, seat)) {
    return getPartnerSeat(seat);
  }
  return seat;
}

// =========================================================================
// Regular Octagon Coordinate System (0..100 normalized space, 90° symmetry)
// =========================================================================

export interface BoardPoint {
  x: number;
  y: number;
}

export function rotateBoardPoint(
  pt: BoardPoint,
  clockwiseQuarterTurns: number
): BoardPoint {
  const turns = ((clockwiseQuarterTurns % 4) + 4) % 4;
  let { x, y } = pt;
  for (let i = 0; i < turns; i++) {
    const nextX = 100 - y;
    const nextY = x;
    x = nextX;
    y = nextY;
  }
  return { x, y };
}

/**
 * Returns the 8 vertices of a regular octagon centered at (50, 50) with apothem `apothem`.
 * Order: clockwise starting from bottom-right vertex.
 */
export function getOctagonVertices(apothem: number): BoardPoint[] {
  const halfSide = apothem * Math.tan(Math.PI / 8); // ~0.4142 * apothem
  const basePair: BoardPoint[] = [
    { x: 50 + halfSide, y: 50 + apothem }, // bottom-right
    { x: 50 - halfSide, y: 50 + apothem }, // bottom-left
  ];
  const verts: BoardPoint[] = [];
  for (let q = 0; q < 4; q++) {
    verts.push(rotateBoardPoint(basePair[0], q));
    verts.push(rotateBoardPoint(basePair[1], q));
  }
  return verts;
}

export function getOctagonPointsAttr(apothem: number): string {
  return getOctagonVertices(apothem)
    .map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`)
    .join(" ");
}

const TRACK_OCTAGON_VERTS = getOctagonVertices(42.8);

/**
 * Computes the unrotated (Seat 0 at Bottom) coordinate for any of the 72 octagonal track holes.
 * Each of the 8 octagon sides carries exactly 9 evenly spaced holes (8 × 9 = 72).
 */
export function getTrackHolePoint(index: number): BoardPoint {
  const idx = ((index % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const sideIdx = Math.floor(idx / 9); // 0..7
  const stepOnSide = idx % 9; // 0..8
  const startV = TRACK_OCTAGON_VERTS[sideIdx];
  const endV = TRACK_OCTAGON_VERTS[(sideIdx + 1) % 8];
  // t in (0.5/9 .. 8.5/9) so midpoint hole #5 (step 4) lands dead center at t=0.5!
  const t = (stepOnSide + 0.5) / 9;
  return {
    x: startV.x + (endV.x - startV.x) * t,
    y: startV.y + (endV.y - startV.y) * t,
  };
}

/**
 * Computes an inward-offset label point for track numbering (1..18 per quadrant).
 */
export function getTrackNumberPoint(index: number): BoardPoint {
  const pt = getTrackHolePoint(index);
  const dx = 50 - pt.x;
  const dy = 50 - pt.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: pt.x + (dx / len) * 4.4,
    y: pt.y + (dy / len) * 4.4,
  };
}

/**
 * Computes the unrotated coordinate for a safe/goal hole (pos 0..3) of `seat`.
 * Runs straight inward from hole #5 (center of cardinal edge) toward the central beige octagon.
 */
export function getSafeHolePoint(seat: number, pos: number): BoardPoint {
  const basePt: BoardPoint = {
    x: 50,
    y: 86.2 - pos * 4.7, // 86.2, 81.5, 76.8, 72.1 (stops cleanly outside beige octagon at ~69)
  };
  return rotateBoardPoint(basePt, seat);
}

/**
 * Computes the unrotated coordinate for a base home pocket hole (pos 0..3) of `seat`,
 * tucked cleanly inside the angled corner pocket beside the diagonal side.
 */
export function getBaseHolePoint(seat: number, pos: number): BoardPoint {
  const offsets: BoardPoint[] = [
    { x: 25.5, y: 78.2 },
    { x: 30.8, y: 78.2 },
    { x: 25.5, y: 72.8 },
    { x: 30.8, y: 72.8 },
  ];
  return rotateBoardPoint(offsets[pos % 4], seat);
}

/**
 * Computes the unrotated coordinate for the cardinal Suit emblem (♠ ♥ ♣ ♦) of `seat`.
 */
export function getSuitEmblemPoint(seat: number): BoardPoint {
  return rotateBoardPoint({ x: 50, y: 66.2 }, seat);
}

export function getMarblePoint(
  marble: JackarooMarble,
  viewRotationQuarterTurns: number
): BoardPoint {
  let raw: BoardPoint;
  if (marble.zone === "base") {
    raw = getBaseHolePoint(marble.seat, marble.pos);
  } else if (marble.zone === "safe") {
    raw = getSafeHolePoint(marble.safeSeat ?? marble.seat, marble.pos);
  } else {
    raw = getTrackHolePoint(marble.pos);
  }
  return rotateBoardPoint(raw, viewRotationQuarterTurns);
}

// =========================================================================
// Initial Marbles & 2-Deck Card Creation (104 cards + optional 4 Jokers)
// =========================================================================

export function createInitialMarbles(): JackarooMarble[] {
  const list: JackarooMarble[] = [];
  for (let seat = 0; seat < 4; seat++) {
    const color = SEAT_COLORS[seat];
    for (let pos = 0; pos < MARBLES_PER_SEAT; pos++) {
      list.push({
        id: `m_${seat}_${pos}`,
        seat,
        color,
        zone: "base",
        pos,
      });
    }
  }
  return list;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createShuffledJackarooDeck(
  includeJokers: boolean
): JackarooCard[] {
  const suits: JackarooSuit[] = ["spades", "hearts", "diamonds", "clubs"];
  const ranks: JackarooRank[] = [
    "A",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "J",
    "Q",
    "K",
  ];

  const cards: JackarooCard[] = [];
  let seq = 0;
  const nextId = () => `jk_${Date.now().toString(36)}_${seq++}`;

  // Two full 52-card decks = 104 cards
  for (let deckIdx = 0; deckIdx < 2; deckIdx++) {
    for (const suit of suits) {
      for (const rank of ranks) {
        cards.push({ id: nextId(), suit, rank });
      }
    }
  }

  if (includeJokers) {
    for (let i = 0; i < 4; i++) {
      cards.push({ id: nextId(), suit: "joker", rank: "JOKER" });
    }
  }

  return shuffle(cards);
}

export function drawJackarooCards(
  drawPile: JackarooCard[],
  buriedDiscard: JackarooCard[],
  count: number,
  includeJokers: boolean
): {
  drawn: JackarooCard[];
  nextDrawPile: JackarooCard[];
  nextBuriedDiscard: JackarooCard[];
} {
  let pile = [...drawPile];
  let buried = [...buriedDiscard];
  const drawn: JackarooCard[] = [];

  for (let i = 0; i < count; i++) {
    if (pile.length === 0) {
      if (buried.length > 0) {
        pile = shuffle(buried);
        buried = [];
      } else {
        pile = createShuffledJackarooDeck(includeJokers);
      }
    }
    const card = pile.pop();
    if (card) drawn.push(card);
  }

  return { drawn, nextDrawPile: pile, nextBuriedDiscard: buried };
}

// =========================================================================
// Move Simulation & Legal Move Generation (Strict Custom Rules)
// =========================================================================

export type JackarooMove =
  | { type: "spawn"; marbleId: string }
  | { type: "forward"; marbleId: string; steps: number }
  | { type: "backward4"; marbleId: string }
  | { type: "swap"; marbleId: string; targetMarbleId: string }
  | {
      type: "split7";
      marbleAId: string;
      stepsA: number;
      marbleBId: string;
      stepsB: number;
    };

function findMarbleAtTrack(
  marbles: JackarooMarble[],
  trackPos: number,
  excludeId?: string
): JackarooMarble | undefined {
  return marbles.find(
    (m) => m.zone === "track" && m.pos === trackPos && m.id !== excludeId
  );
}

function findMarbleAtSafe(
  marbles: JackarooMarble[],
  safeSeat: number,
  safePos: number,
  excludeId?: string
): JackarooMarble | undefined {
  return marbles.find(
    (m) =>
      m.zone === "safe" &&
      (m.safeSeat ?? m.seat) === safeSeat &&
      m.pos === safePos &&
      m.id !== excludeId
  );
}

function findFreeBaseSlot(marbles: JackarooMarble[], seat: number): number {
  const occupied = new Set(
    marbles.filter((m) => m.seat === seat && m.zone === "base").map((m) => m.pos)
  );
  for (let i = 0; i < MARBLES_PER_SEAT; i++) {
    if (!occupied.has(i)) return i;
  }
  return 0;
}

interface SingleStepResult {
  nextZone: "track" | "safe";
  nextPos: number;
  nextSafeSeat?: number;
  eatenMarbleId: string | null;
}

function simulateForwardMove(
  marbles: JackarooMarble[],
  marble: JackarooMarble,
  steps: number,
  mode: JackarooMode
): SingleStepResult | null {
  if (steps <= 0 || marble.zone === "base") return null;

  const ownerSeat = marble.seat;
  const homeEntry = getSeatHomeEntry(ownerSeat);

  if (marble.zone === "safe") {
    const laneSeat = marble.safeSeat ?? marble.seat;
    if (laneSeat === ownerSeat) {
      const targetPos = marble.pos + steps;
      if (targetPos >= SAFE_LENGTH) return null;
      for (let p = marble.pos + 1; p <= targetPos; p++) {
        if (findMarbleAtSafe(marbles, ownerSeat, p, marble.id)) return null;
      }
      return {
        nextZone: "safe",
        nextPos: targetPos,
        nextSafeSeat: ownerSeat,
        eatenMarbleId: null,
      };
    }

    const exitHole = getSeatHomeEntry(laneSeat);
    const remainingSteps = steps - 1;
    const targetTrack = (exitHole + remainingSteps) % TRACK_LENGTH;
    const occupant = findMarbleAtTrack(marbles, targetTrack, marble.id);
    if (occupant && isFriendlySeat(ownerSeat, occupant.seat, mode)) return null;
    return {
      nextZone: "track",
      nextPos: targetTrack,
      eatenMarbleId: occupant ? occupant.id : null,
    };
  }

  const distToHomeEntry =
    (homeEntry - marble.pos + TRACK_LENGTH) % TRACK_LENGTH;

  if (steps > distToHomeEntry && steps <= distToHomeEntry + SAFE_LENGTH) {
    const safePos = steps - distToHomeEntry - 1;
    for (let p = 0; p <= safePos; p++) {
      if (findMarbleAtSafe(marbles, ownerSeat, p, marble.id)) return null;
    }
    return {
      nextZone: "safe",
      nextPos: safePos,
      nextSafeSeat: ownerSeat,
      eatenMarbleId: null,
    };
  }

  const targetTrack = (marble.pos + steps) % TRACK_LENGTH;
  const occupant = findMarbleAtTrack(marbles, targetTrack, marble.id);
  if (occupant && isFriendlySeat(ownerSeat, occupant.seat, mode)) return null;

  return {
    nextZone: "track",
    nextPos: targetTrack,
    eatenMarbleId: occupant ? occupant.id : null,
  };
}

function simulateBackward4Move(
  marbles: JackarooMarble[],
  marble: JackarooMarble,
  mode: JackarooMode
): SingleStepResult | null {
  if (marble.zone !== "track") return null;
  const targetTrack = (marble.pos - 4 + TRACK_LENGTH) % TRACK_LENGTH;
  const occupant = findMarbleAtTrack(marbles, targetTrack, marble.id);
  if (occupant && isFriendlySeat(marble.seat, occupant.seat, mode)) return null;
  return {
    nextZone: "track",
    nextPos: targetTrack,
    eatenMarbleId: occupant ? occupant.id : null,
  };
}

function simulateSpawnMove(
  marbles: JackarooMarble[],
  marble: JackarooMarble,
  mode: JackarooMode
): SingleStepResult | null {
  if (marble.zone !== "base") return null;
  const startHole = getSeatStartHole(marble.seat);
  const occupant = findMarbleAtTrack(marbles, startHole, marble.id);
  if (occupant && isFriendlySeat(marble.seat, occupant.seat, mode)) return null;
  return {
    nextZone: "track",
    nextPos: startHole,
    eatenMarbleId: occupant ? occupant.id : null,
  };
}

export function getLegalMovesForCard(params: {
  card: JackarooCard;
  marbles: JackarooMarble[];
  seat: number;
  mode: JackarooMode;
}): JackarooMove[] {
  const { card, marbles, seat, mode } = params;
  const controlledSeat = getControlledSeat(marbles, seat, mode);
  const myMarbles = marbles.filter((m) => m.seat === controlledSeat);
  const moves: JackarooMove[] = [];

  const addSpawns = () => {
    const baseMarble = myMarbles.find((m) => m.zone === "base");
    if (baseMarble && simulateSpawnMove(marbles, baseMarble, mode)) {
      moves.push({ type: "spawn", marbleId: baseMarble.id });
    }
  };

  const addForwards = (steps: number) => {
    for (const m of myMarbles) {
      if (simulateForwardMove(marbles, m, steps, mode)) {
        moves.push({ type: "forward", marbleId: m.id, steps });
      }
    }
  };

  const addSwaps = () => {
    const myActive = myMarbles.filter((m) => m.zone !== "base");
    // allowSwapProtected: true — includes opponents' track AND safe/goal marbles!
    const otherActive = marbles.filter(
      (m) => m.seat !== controlledSeat && m.zone !== "base"
    );
    for (const mine of myActive) {
      for (const target of otherActive) {
        moves.push({
          type: "swap",
          marbleId: mine.id,
          targetMarbleId: target.id,
        });
      }
    }
  };

  switch (card.rank) {
    case "K":
      addSpawns();
      addForwards(13);
      break;
    case "A":
      addSpawns();
      addForwards(1);
      addForwards(11);
      break;
    case "Q":
      addForwards(12);
      break;
    case "J":
      addSwaps();
      break;
    case "4":
      // Strictly backward_only!
      for (const m of myMarbles) {
        if (simulateBackward4Move(marbles, m, mode)) {
          moves.push({ type: "backward4", marbleId: m.id });
        }
      }
      break;
    case "7": {
      addForwards(7);
      const active = myMarbles.filter((m) => m.zone !== "base");
      if (active.length >= 2) {
        for (const mA of active) {
          for (let stepsA = 1; stepsA <= 6; stepsA++) {
            const resA = simulateForwardMove(marbles, mA, stepsA, mode);
            if (!resA) continue;
            const afterA = applySingleStep(marbles, mA.id, resA);
            const stepsB = 7 - stepsA;
            for (const mB of active) {
              if (mB.id === mA.id) continue;
              const liveB = afterA.find((x) => x.id === mB.id);
              if (!liveB) continue;
              if (simulateForwardMove(afterA, liveB, stepsB, mode)) {
                moves.push({
                  type: "split7",
                  marbleAId: mA.id,
                  stepsA,
                  marbleBId: mB.id,
                  stepsB,
                });
              }
            }
          }
        }
      }
      break;
    }
    case "JOKER":
      addSpawns();
      for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) {
        addForwards(s);
      }
      addSwaps();
      break;
    default: {
      const n = Number.parseInt(card.rank, 10);
      if (!Number.isNaN(n)) addForwards(n);
      break;
    }
  }

  return moves;
}

function applySingleStep(
  marbles: JackarooMarble[],
  marbleId: string,
  stepRes: SingleStepResult
): JackarooMarble[] {
  let next = marbles.map((m) => {
    if (m.id !== marbleId) return m;
    if (stepRes.nextZone === "safe") {
      return {
        ...m,
        zone: "safe" as const,
        pos: stepRes.nextPos,
        safeSeat: stepRes.nextSafeSeat ?? m.seat,
      };
    }
    return {
      ...m,
      zone: "track" as const,
      pos: stepRes.nextPos,
      safeSeat: undefined,
    };
  });

  if (stepRes.eatenMarbleId) {
    const victim = next.find((m) => m.id === stepRes.eatenMarbleId);
    if (victim) {
      const freeSlot = findFreeBaseSlot(next, victim.seat);
      next = next.map((m) =>
        m.id === victim.id
          ? { ...m, zone: "base" as const, pos: freeSlot, safeSeat: undefined }
          : m
      );
    }
  }

  return next;
}

export function applyJackarooMove(params: {
  marbles: JackarooMarble[];
  move: JackarooMove;
  seat: number;
  mode: JackarooMode;
}): {
  marbles: JackarooMarble[];
  eatenMarbleId: string | null;
  swappedMarbleIds: [string, string] | null;
  winnerSeats: number[];
} | null {
  const { marbles, move, seat, mode } = params;
  let nextMarbles: JackarooMarble[] = marbles;
  let eatenMarbleId: string | null = null;
  let swappedMarbleIds: [string, string] | null = null;

  if (move.type === "spawn") {
    const m = marbles.find((x) => x.id === move.marbleId);
    if (!m) return null;
    const res = simulateSpawnMove(marbles, m, mode);
    if (!res) return null;
    nextMarbles = applySingleStep(marbles, m.id, res);
    eatenMarbleId = res.eatenMarbleId;
  } else if (move.type === "forward") {
    const m = marbles.find((x) => x.id === move.marbleId);
    if (!m) return null;
    const res = simulateForwardMove(marbles, m, move.steps, mode);
    if (!res) return null;
    nextMarbles = applySingleStep(marbles, m.id, res);
    eatenMarbleId = res.eatenMarbleId;
  } else if (move.type === "backward4") {
    const m = marbles.find((x) => x.id === move.marbleId);
    if (!m) return null;
    const res = simulateBackward4Move(marbles, m, mode);
    if (!res) return null;
    nextMarbles = applySingleStep(marbles, m.id, res);
    eatenMarbleId = res.eatenMarbleId;
  } else if (move.type === "swap") {
    const mA = marbles.find((x) => x.id === move.marbleId);
    const mB = marbles.find((x) => x.id === move.targetMarbleId);
    if (!mA || !mB || mA.zone === "base" || mB.zone === "base") return null;

    nextMarbles = marbles.map((m) => {
      if (m.id === mA.id) {
        return {
          ...m,
          zone: mB.zone,
          pos: mB.pos,
          safeSeat: mB.zone === "safe" ? mB.safeSeat ?? mB.seat : undefined,
        };
      }
      if (m.id === mB.id) {
        return {
          ...m,
          zone: mA.zone,
          pos: mA.pos,
          safeSeat: mA.zone === "safe" ? mA.safeSeat ?? mA.seat : undefined,
        };
      }
      return m;
    });
    swappedMarbleIds = [mA.id, mB.id];
  } else if (move.type === "split7") {
    if (move.stepsA + move.stepsB !== 7) return null;
    const mA = marbles.find((x) => x.id === move.marbleAId);
    if (!mA) return null;
    const resA = simulateForwardMove(marbles, mA, move.stepsA, mode);
    if (!resA) return null;
    const afterA = applySingleStep(marbles, mA.id, resA);

    const mB = afterA.find((x) => x.id === move.marbleBId);
    if (!mB) return null;
    const resB = simulateForwardMove(afterA, mB, move.stepsB, mode);
    if (!resB) return null;
    nextMarbles = applySingleStep(afterA, mB.id, resB);
    eatenMarbleId = resB.eatenMarbleId ?? resA.eatenMarbleId;
  }

  const winnerSeats: number[] = [];
  if (mode === "teams") {
    const partner = getPartnerSeat(seat);
    if (
      isSeatFinished(nextMarbles, seat) &&
      isSeatFinished(nextMarbles, partner)
    ) {
      winnerSeats.push(seat, partner);
    }
  } else {
    if (isSeatFinished(nextMarbles, seat)) {
      winnerSeats.push(seat);
    }
  }

  return {
    marbles: nextMarbles,
    eatenMarbleId,
    swappedMarbleIds,
    winnerSeats,
  };
}

export function chooseBotJackarooMove(params: {
  hand: JackarooCard[];
  marbles: JackarooMarble[];
  seat: number;
  mode: JackarooMode;
}): { card: JackarooCard; move: JackarooMove } | { burnCard: JackarooCard } | null {
  const { hand, marbles, seat, mode } = params;
  if (hand.length === 0) return null;

  let best: { card: JackarooCard; move: JackarooMove; score: number } | null =
    null;

  for (const card of hand) {
    const legal = getLegalMovesForCard({ card, marbles, seat, mode });
    for (const move of legal) {
      const sim = applyJackarooMove({ marbles, move, seat, mode });
      if (!sim) continue;

      let score = 10;
      if (sim.winnerSeats.length > 0) score += 1000;
      if (sim.eatenMarbleId) score += 120;
      if (move.type === "spawn") score += 95;

      const controlled = getControlledSeat(marbles, seat, mode);
      const prevSafe = marbles.filter(
        (m) =>
          m.seat === controlled &&
          m.zone === "safe" &&
          (m.safeSeat ?? m.seat) === controlled
      ).length;
      const nextSafe = sim.marbles.filter(
        (m) =>
          m.seat === controlled &&
          m.zone === "safe" &&
          (m.safeSeat ?? m.seat) === controlled
      ).length;
      if (nextSafe > prevSafe) score += 160;

      if (move.type === "forward") score += move.steps * 3;
      if (move.type === "split7") score += 35;
      if (move.type === "backward4") score += 22;
      if (move.type === "swap") {
        const target = marbles.find((m) => m.id === move.targetMarbleId);
        score += target?.zone === "safe" ? 130 : 30;
      }

      if (card.rank === "JOKER") score -= 30;

      if (!best || score > best.score) {
        best = { card, move, score };
      }
    }
  }

  if (best) {
    return { card: best.card, move: best.move };
  }

  const burnCard =
    hand.find((c) => c.rank !== "K" && c.rank !== "A" && c.rank !== "JOKER") ??
    hand[0];
  return { burnCard };
}

export function getCardRankLabel(rank: JackarooRank): string {
  switch (rank) {
    case "K":
      return "شيخ (إخراج / 13)";
    case "A":
      return "قص (إخراج / 1 / 11)";
    case "Q":
      return "ملكة (12)";
    case "J":
      return "بنت / ولد (تبديل حتى داخل الحماية)";
    case "4":
      return "4 خطوات للخلف فقط";
    case "7":
      return "7 خطوات (تقسيم على خرزة أو خرزتين)";
    case "JOKER":
      return "جوكر (حركة حرة)";
    default:
      return `${rank} خطوات للأمام`;
  }
}
