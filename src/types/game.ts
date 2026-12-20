export type RoomPhase =
  | "lobby"
  | "countdown"
  | "active"
  | "reviewing"
  | "round_result"
  | "finished";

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

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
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
}

export interface RoomData {
  code: string;
  hostId: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: Record<string, Player>;
  kickedPlayerIds: string[];
  currentRound: number;
  currentPrompt: GamePrompt | null;
  usedPromptIds: string[];
  countdownStartedAt: number | null;
  roundStartedAt: number | null;
  claim: RoundClaim | null;
  lastRejectedNotice: RejectedNotice | null;
  lastRoundOutcome: LastRoundOutcome | null;
  createdAt: number;
  updatedAt: number;
}
