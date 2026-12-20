import type {
  JackarooCard,
  JackarooMarble,
  JackarooMode,
  JackarooRank,
  JackarooSeatColor,
  JackarooSuit,
} from "@/types/game";

export const TRACK_LENGTH = 56;
export const SAFE_LENGTH = 4;
export const MARBLES_PER_SEAT = 4;

export const SEAT_COLORS: readonly JackarooSeatColor[] = [
  "red",
  "blue",
  "yellow",
  "green",
] as const;

export const SEAT_COLOR_HEX: Record<JackarooSeatColor, string> = {
  red: "#ef4444",
  blue: "#3b82f6",
  yellow: "#eab308",
  green: "#22c55e",
};

export const SEAT_COLOR_LABELS: Record<JackarooSeatColor, string> = {
  red: "أحمر",
  blue: "أزرق",
  yellow: "أصفر",
  green: "أخضر",
};

export function getSeatHomeEntry(seat: number): number {
  return (seat * 14 + 7) % TRACK_LENGTH; // 7, 21, 35, 49
}

export function getSeatStartHole(seat: number): number {
  return (seat * 14 + 9) % TRACK_LENGTH; // 9, 23, 37, 51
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
 * they automatically play using their partner's marbles until the team wins.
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
// Board Coordinate System (0..100 normalized space, 90° rotational symmetry)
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
 * Computes the unrotated (Seat 0 at Bottom) coordinate for any outer track hole 0..55.
 */
export function getTrackHolePoint(index: number): BoardPoint {
  const idx = ((index % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const side = Math.floor(idx / 14); // 0: bottom, 1: left, 2: top, 3: right
  const step = idx % 14; // 0..13
  // Bottom edge runs right-to-left (clockwise) so hole 7 is dead center (x=50, y=91)
  const basePt: BoardPoint = {
    x: 89 - step * (78 / 14),
    y: 91,
  };
  return rotateBoardPoint(basePt, side);
}

/**
 * Computes the unrotated coordinate for a safe/goal hole (pos 0..3) of `seat`.
 */
export function getSafeHolePoint(seat: number, pos: number): BoardPoint {
  const basePt: BoardPoint = {
    x: 50,
    y: 83 - pos * 6.4,
  };
  return rotateBoardPoint(basePt, seat);
}

/**
 * Computes the unrotated coordinate for a base home hole (pos 0..3) of `seat`.
 */
export function getBaseHolePoint(seat: number, pos: number): BoardPoint {
  const offsets: BoardPoint[] = [
    { x: 19, y: 80 },
    { x: 25.5, y: 80 },
    { x: 19, y: 73.5 },
    { x: 25.5, y: 73.5 },
  ];
  return rotateBoardPoint(offsets[pos % 4], seat);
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

/**
 * Computes exact landing position for moving one marble forward `steps` steps.
 * Returns null if the move is illegal (overshoots safe zone, lands on friendly marble, etc.).
 */
function simulateForwardMove(
  marbles: JackarooMarble[],
  marble: JackarooMarble,
  steps: number,
  mode: JackarooMode
): SingleStepResult | null {
  if (steps <= 0 || marble.zone === "base") return null;

  const ownerSeat = marble.seat;
  const homeEntry = getSeatHomeEntry(ownerSeat);

  // Case A: Marble is inside a safe zone
  if (marble.zone === "safe") {
    const laneSeat = marble.safeSeat ?? marble.seat;
    // If marble is in its OWN safe lane, advance deeper inside 0..3 without jumping over own marble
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

    // If marble was swapped into an opponent's safe lane (via J), stepping forward exits onto that lane's homeEntry + remaining steps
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

  // Case B: Marble is on main track (0..55)
  const distToHomeEntry =
    (homeEntry - marble.pos + TRACK_LENGTH) % TRACK_LENGTH;

  // Enter own safe zone when crossing homeEntry (distToHomeEntry < steps <= distToHomeEntry + 4)
  if (steps > distToHomeEntry && steps <= distToHomeEntry + SAFE_LENGTH) {
    const safePos = steps - distToHomeEntry - 1; // 0..3
    // Cannot jump over or land on any marble already inside own safe zone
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

  // Overshot safe zone? If marble was within 1..13 of homeEntry and tries to go past safe[3], disallow if it would exceed safe[3],
  // or continue on outer track cleanly only when distToHomeEntry >= steps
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

/**
 * Generates all legal moves for a given card & active seat.
 * Enforces:
 * - K / A: spawn OR forward (K=13, A=1 or 11)
 * - 4: strictly backward_only by 4 steps
 * - J: swap with ANY other player's non-base marble, INCLUDING inside Safe/Goal (allowSwapProtected: true)
 * - 7: full 7 on 1 marble OR split (1+6 .. 6+1) across 2 marbles
 * - JOKER: spawn, forward 1..13, or swap
 */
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
      // Full 7 steps on 1 marble
      addForwards(7);
      // Split 7 across 2 distinct controlled marbles (1+6 .. 6+1)
      const active = myMarbles.filter((m) => m.zone !== "base");
      if (active.length >= 2) {
        for (const mA of active) {
          for (let stepsA = 1; stepsA <= 6; stepsA++) {
            const resA = simulateForwardMove(marbles, mA, stepsA, mode);
            if (!resA) continue;
            // Apply temporary state after marble A moves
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

  // Check win condition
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

// =========================================================================
// Smart Jackaroo Bot Heuristic
// =========================================================================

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

      // Count how many controlled marbles are now in their own safe zone
      const controlled = getControlledSeat(marbles, seat, mode);
      const prevSafe = marbles.filter(
        (m) => m.seat === controlled && m.zone === "safe" && (m.safeSeat ?? m.seat) === controlled
      ).length;
      const nextSafe = sim.marbles.filter(
        (m) => m.seat === controlled && m.zone === "safe" && (m.safeSeat ?? m.seat) === controlled
      ).length;
      if (nextSafe > prevSafe) score += 160;

      if (move.type === "forward") score += move.steps * 3;
      if (move.type === "split7") score += 35;
      if (move.type === "backward4") score += 22;
      if (move.type === "swap") {
        // Favor swapping with an opponent's marble inside their safe zone!
        const target = marbles.find((m) => m.id === move.targetMarbleId);
        score += target?.zone === "safe" ? 130 : 30;
      }

      // Preserve Joker slightly when another good move exists
      if (card.rank === "JOKER") score -= 30;

      if (!best || score > best.score) {
        best = { card, move, score };
      }
    }
  }

  if (best) {
    return { card: best.card, move: best.move };
  }

  // No legal move -> burn lowest priority card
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
      return "بنت (12)";
    case "J":
      return "ولد (تبديل مع أي خرزة)";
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
