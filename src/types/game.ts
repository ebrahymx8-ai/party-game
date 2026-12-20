export type GameId = "jibha" | "meen_akthar" | "bara" | "uno" | "jackaroo";

export type PlayableGameId = "jibha" | "meen_akthar" | "bara" | "uno";

export type RejectBehavior = "resume" | "next_round";

export type VoteDecision = "accept" | "reject";

export type PromptCategory =
  | "colors"
  | "home"
  | "kitchen"
  | "weird"
  | "wearables";

export interface GamePrompt {
  id: string;
  text: string;
  category: PromptCategory;
  emoji: string;
}

export interface MeenAktharQuestion {
  id: string;
  text: string;
  emoji: string;
}

export interface BaraTopic {
  id: string;
  category: string;
  word: string;
  options: string[];
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  isBot?: boolean;
  score: number;
  joinedAt: number;
  avatarColor: string;
}

export interface RoundClaim {
  playerId: string;
  playerName: string;
  snapshotDataUrl: string;
  claimedAt: number;
  votes: Record<string, VoteDecision>;
  varRequestedBy?: string | null;
}

export interface RejectedNotice {
  playerName: string;
  at: number;
}

export interface LastRoundOutcome {
  roundNumber: number;
  promptText: string;
  winnerId: string | null;
  winnerName: string | null;
  snapshotDataUrl: string | null;
  reason: "accepted" | "rejected_skip" | "skipped";
}

export interface RoomSettings {
  totalRounds: number;
  onRejectBehavior: RejectBehavior;
  unoOpenWeaponStacking?: boolean;
}

/**
 * Stored in `rooms/{roomCode}` — changes ONLY on player join/leave/kick,
 * score updates, settings, or host switching `activeGame`.
 * Keeping this separate from rapid `gameState` updates avoids re-rendering WebRTC/CameraGrid.
 */
export interface RoomMeta {
  code: string;
  hostId: string;
  activeGame: GameId;
  settings: RoomSettings;
  players: Record<string, Player>;
  kickedPlayerIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type JibhaPhase =
  | "lobby"
  | "countdown"
  | "active"
  | "reviewing"
  | "round_result"
  | "finished";

export interface JibhaState {
  phase: JibhaPhase;
  currentRound: number;
  currentPrompt: GamePrompt | null;
  usedPromptIds: string[];
  countdownStartedAt: number | null;
  roundStartedAt: number | null;
  claim: RoundClaim | null;
  lastRejectedNotice: RejectedNotice | null;
  lastRoundOutcome: LastRoundOutcome | null;
}

export type MeenAktharPhase = "lobby" | "voting" | "reveal" | "finished";

export interface MeenAktharState {
  phase: MeenAktharPhase;
  currentRound: number;
  currentQuestion: MeenAktharQuestion | null;
  usedQuestionIds: string[];
  /** voterId -> targetPlayerId */
  votes: Record<string, string>;
  winnerIds: string[];
  voteCounts: Record<string, number>;
}

export type BaraPhase =
  | "lobby"
  | "reveal_roles"
  | "discussion"
  | "voting"
  | "outsider_guess"
  | "round_result"
  | "finished";

export interface BaraRoundSummary {
  outsiderId: string;
  outsiderName: string;
  secretWord: string;
  category: string;
  caughtByVote: boolean;
  outsiderGuessedWord: string | null;
  outsiderRescued: boolean;
  correctVoterIds: string[];
  pointsAwarded: Record<string, number>;
}

export interface BaraState {
  phase: BaraPhase;
  currentRound: number;
  topic: BaraTopic | null;
  usedTopicIds: string[];
  outsiderId: string | null;
  readyPlayerIds: string[];
  /** voterId -> suspectedPlayerId */
  votes: Record<string, string>;
  outsiderGuess: string | null;
  summary: BaraRoundSummary | null;
}

export type UnoColor = "red" | "blue" | "green" | "yellow";
export type UnoCardColor = UnoColor | "wild";
export type UnoCardValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "draw4";

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
}

export type UnoPhase = "lobby" | "playing" | "round_result";

export interface UnoRules {
  openWeaponStacking: boolean;
}

export interface UnoActionEvent {
  id: string;
  type: "play" | "draw" | "catch_uno";
  actorId: string;
  card?: UnoCard;
  drawCount?: number;
  skippedPlayerId?: string | null;
  reversed?: boolean;
  colorChanged?: boolean;
  stackedDraw?: boolean;
}

export interface UnoState {
  phase: UnoPhase;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  direction: 1 | -1;
  activeColor: UnoColor;
  discardTop: UnoCard | null;
  drawPileCount: number;
  handCounts: Record<string, number>;
  pendingDraw: number;
  rules: UnoRules;
  drawnPlayableCardId: string | null;
  unoVulnerablePlayerId: string | null;
  unoSafePlayerIds: string[];
  lastActionText: string | null;
  lastEvent?: UnoActionEvent | null;
  winnerId: string | null;
  winnerName: string | null;
}

export interface UnoHandDoc {
  cards: UnoCard[];
  updatedAt: number;
}

export interface UnoDeckDoc {
  drawPile: UnoCard[];
  buriedDiscard: UnoCard[];
  updatedAt: number;
}

/**
 * Stored in `rooms/{roomCode}/state/current` — subscribable independently from RoomMeta
 * so round timers, votes, and game phases never interrupt or re-render the camera mesh.
 */
export interface RoomGameState {
  activeGame: GameId;
  jibha: JibhaState;
  meenAkthar: MeenAktharState;
  bara: BaraState;
  uno: UnoState;
  updatedAt: number;
}
