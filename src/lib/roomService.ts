import {
  doc,
  onSnapshot,
  runTransaction,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import {
  DEFAULT_ROUNDS,
  MAX_PLAYERS,
  PLAYER_COLORS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from "@/lib/constants";
import { pickRandomUnusedPrompt } from "@/lib/prompts";
import type {
  Player,
  RejectBehavior,
  RoomData,
  RoomSettings,
  VoteDecision,
} from "@/types/game";

export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function getRoomRef(roomCode: string) {
  return doc(getFirebaseDb(), "rooms", normalizeRoomCode(roomCode));
}

function pickAvatarColor(existingPlayers: Record<string, Player>): string {
  const used = new Set(Object.values(existingPlayers).map((p) => p.avatarColor));
  for (const color of PLAYER_COLORS) {
    if (!used.has(color)) return color;
  }
  return PLAYER_COLORS[Object.keys(existingPlayers).length % PLAYER_COLORS.length];
}

export async function createRoom(params: {
  playerId: string;
  playerName: string;
  totalRounds?: number;
  onRejectBehavior?: RejectBehavior;
}): Promise<string> {
  const db = getFirebaseDb();
  const trimmedName = params.playerName.trim();
  if (!trimmedName) {
    throw new Error("يرجى إدخال اسمك أولاً");
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const roomRef = doc(db, "rooms", code);
    const now = Date.now();

    const created = await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (snap.exists()) return false;

      const hostPlayer: Player = {
        id: params.playerId,
        name: trimmedName,
        isHost: true,
        score: 0,
        joinedAt: now,
        avatarColor: PLAYER_COLORS[0],
      };

      const newRoom: RoomData = {
        code,
        hostId: params.playerId,
        phase: "lobby",
        settings: {
          totalRounds: params.totalRounds ?? DEFAULT_ROUNDS,
          onRejectBehavior: params.onRejectBehavior ?? "resume",
        },
        players: {
          [params.playerId]: hostPlayer,
        },
        kickedPlayerIds: [],
        currentRound: 0,
        currentPrompt: null,
        usedPromptIds: [],
        countdownStartedAt: null,
        roundStartedAt: null,
        claim: null,
        lastRejectedNotice: null,
        lastRoundOutcome: null,
        createdAt: now,
        updatedAt: now,
      };

      tx.set(roomRef, newRoom);
      return true;
    });

    if (created) return code;
  }

  throw new Error("تعذر إنشاء الغرفة، حاول مرة أخرى.");
}

export async function joinRoom(params: {
  roomCode: string;
  playerId: string;
  playerName: string;
}): Promise<RoomData> {
  const code = normalizeRoomCode(params.roomCode);
  const trimmedName = params.playerName.trim();
  if (!code) throw new Error("يرجى إدخال رمز الغرفة");
  if (!trimmedName) throw new Error("يرجى إدخال اسمك أولاً");

  const db = getFirebaseDb();
  const roomRef = getRoomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      throw new Error("الغرفة غير موجودة. تأكد من الرمز وحاول مجدداً.");
    }

    const room = snap.data() as RoomData;
    const now = Date.now();

    if (room.kickedPlayerIds?.includes(params.playerId)) {
      throw new Error("تم طردك من هذه الغرفة ولا يمكنك الانضمام مجدداً.");
    }

    const existingPlayer = room.players[params.playerId];
    if (existingPlayer) {
      const updatedPlayers = {
        ...room.players,
        [params.playerId]: {
          ...existingPlayer,
          name: trimmedName,
        },
      };
      tx.update(roomRef, {
        players: updatedPlayers,
        updatedAt: now,
      });
      return { ...room, players: updatedPlayers, updatedAt: now };
    }

    const playerCount = Object.keys(room.players).length;
    if (playerCount >= MAX_PLAYERS) {
      throw new Error(`الغرفة ممتلئة (الحد الأقصى ${MAX_PLAYERS} لاعبين).`);
    }

    const newPlayer: Player = {
      id: params.playerId,
      name: trimmedName,
      isHost: false,
      score: 0,
      joinedAt: now,
      avatarColor: pickAvatarColor(room.players),
    };

    const updatedPlayers = {
      ...room.players,
      [params.playerId]: newPlayer,
    };

    tx.update(roomRef, {
      players: updatedPlayers,
      updatedAt: now,
    });

    return { ...room, players: updatedPlayers, updatedAt: now };
  });
}

export function subscribeToRoom(
  roomCode: string,
  onData: (room: RoomData | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const roomRef = getRoomRef(roomCode);
  return onSnapshot(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as RoomData);
    },
    (err) => onError(err)
  );
}

export async function leaveRoom(params: {
  roomCode: string;
  playerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (!room.players[params.playerId]) return;

    const remainingPlayers = { ...room.players };
    delete remainingPlayers[params.playerId];

    const remainingList = Object.values(remainingPlayers).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );

    if (remainingList.length === 0) {
      tx.delete(roomRef);
      return;
    }

    let nextHostId = room.hostId;
    if (room.hostId === params.playerId) {
      const promoted = remainingList[0];
      nextHostId = promoted.id;
      remainingPlayers[promoted.id] = {
        ...promoted,
        isHost: true,
      };
    }

    const updates: Partial<RoomData> = {
      players: remainingPlayers,
      hostId: nextHostId,
      updatedAt: Date.now(),
    };

    if (room.phase === "reviewing" && room.claim) {
      if (room.claim.playerId === params.playerId) {
        updates.phase = "active";
        updates.claim = null;
      } else if (room.claim.votes[params.playerId]) {
        const nextVotes = { ...room.claim.votes };
        delete nextVotes[params.playerId];
        updates.claim = { ...room.claim, votes: nextVotes };
      }
    }

    tx.update(roomRef, updates);
  });
}

export async function kickPlayer(params: {
  roomCode: string;
  hostId: string;
  targetPlayerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (room.hostId !== params.hostId) {
      throw new Error("فقط المضيف يمكنه طرد اللاعبين.");
    }
    if (params.targetPlayerId === params.hostId) return;

    const remainingPlayers = { ...room.players };
    delete remainingPlayers[params.targetPlayerId];

    const kickedPlayerIds = Array.from(
      new Set([...(room.kickedPlayerIds ?? []), params.targetPlayerId])
    );

    const updates: Partial<RoomData> = {
      players: remainingPlayers,
      kickedPlayerIds,
      updatedAt: Date.now(),
    };

    if (room.phase === "reviewing" && room.claim) {
      if (room.claim.playerId === params.targetPlayerId) {
        updates.phase = "active";
        updates.claim = null;
      } else if (room.claim.votes[params.targetPlayerId]) {
        const nextVotes = { ...room.claim.votes };
        delete nextVotes[params.targetPlayerId];
        updates.claim = { ...room.claim, votes: nextVotes };
      }
    }

    tx.update(roomRef, updates);
  });
}

export async function updateRoomSettings(params: {
  roomCode: string;
  settings: RoomSettings;
}): Promise<void> {
  const roomRef = getRoomRef(params.roomCode);
  await updateDoc(roomRef, {
    settings: params.settings,
    updatedAt: Date.now(),
  });
}

export async function startGame(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) throw new Error("الغرفة غير موجودة.");

    const room = snap.data() as RoomData;
    if (room.hostId !== params.hostId) {
      throw new Error("فقط المضيف يمكنه بدء اللعبة.");
    }

    const resetPlayers: Record<string, Player> = {};
    for (const [id, player] of Object.entries(room.players)) {
      resetPlayers[id] = { ...player, score: 0 };
    }

    const { prompt, nextUsedIds } = pickRandomUnusedPrompt(
      room.usedPromptIds ?? []
    );
    const now = Date.now();

    tx.update(roomRef, {
      players: resetPlayers,
      phase: "countdown",
      currentRound: 1,
      currentPrompt: prompt,
      usedPromptIds: nextUsedIds,
      countdownStartedAt: now,
      roundStartedAt: null,
      claim: null,
      lastRejectedNotice: null,
      lastRoundOutcome: null,
      updatedAt: now,
    });
  });
}

export async function activateRound(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (room.hostId !== params.hostId || room.phase !== "countdown") return;

    const now = Date.now();
    tx.update(roomRef, {
      phase: "active",
      roundStartedAt: now,
      updatedAt: now,
    });
  });
}

export async function claimRound(params: {
  roomCode: string;
  playerId: string;
  snapshotDataUrl: string;
}): Promise<{ claimed: boolean; existingClaimant?: string }> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      return { claimed: false };
    }

    const room = snap.data() as RoomData;
    const player = room.players[params.playerId];
    if (!player) {
      return { claimed: false };
    }

    if (room.phase !== "active" || room.claim !== null) {
      return {
        claimed: false,
        existingClaimant: room.claim?.playerName,
      };
    }

    const now = Date.now();
    tx.update(roomRef, {
      phase: "reviewing",
      claim: {
        playerId: player.id,
        playerName: player.name,
        snapshotDataUrl: params.snapshotDataUrl,
        claimedAt: now,
        votes: {},
        varRequestedBy: null,
      },
      lastRejectedNotice: null,
      updatedAt: now,
    });

    return { claimed: true };
  });
}

export async function requestVarReview(params: {
  roomCode: string;
  playerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    const player = room.players[params.playerId];
    if (!player || room.phase !== "reviewing" || !room.claim) return;

    tx.update(roomRef, {
      claim: {
        ...room.claim,
        varRequestedBy: player.name,
      },
      updatedAt: Date.now(),
    });
  });
}

export async function castVote(params: {
  roomCode: string;
  voterId: string;
  decision: VoteDecision;
  forceByHost?: boolean;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (room.phase !== "reviewing" || !room.claim) return;
    if (!room.players[params.voterId]) return;

    const claim = room.claim;
    const eligibleVoterIds = Object.keys(room.players).filter(
      (id) => id !== claim.playerId
    );

    const isHost = room.hostId === params.voterId;
    const isSoloTest = eligibleVoterIds.length === 0 && isHost;

    let finalDecision: VoteDecision | null = null;
    const nextVotes: Record<string, VoteDecision> = { ...claim.votes };

    if ((params.forceByHost && isHost) || isSoloTest) {
      finalDecision = params.decision;
    } else {
      if (params.voterId === claim.playerId) return;
      nextVotes[params.voterId] = params.decision;

      let acceptCount = 0;
      let rejectCount = 0;
      for (const vid of eligibleVoterIds) {
        if (nextVotes[vid] === "accept") acceptCount++;
        if (nextVotes[vid] === "reject") rejectCount++;
      }

      const majority = Math.floor(eligibleVoterIds.length / 2) + 1;
      const totalVoted = acceptCount + rejectCount;

      if (acceptCount >= majority) {
        finalDecision = "accept";
      } else if (
        rejectCount >= majority ||
        (totalVoted >= eligibleVoterIds.length && acceptCount <= rejectCount)
      ) {
        finalDecision = "reject";
      }
    }

    const now = Date.now();

    if (!finalDecision) {
      tx.update(roomRef, {
        claim: {
          ...claim,
          votes: nextVotes,
        },
        updatedAt: now,
      });
      return;
    }

    const isLastRound = room.currentRound >= room.settings.totalRounds;

    if (finalDecision === "accept") {
      const updatedPlayers = { ...room.players };
      if (updatedPlayers[claim.playerId]) {
        updatedPlayers[claim.playerId] = {
          ...updatedPlayers[claim.playerId],
          score: updatedPlayers[claim.playerId].score + 1,
        };
      }

      tx.update(roomRef, {
        players: updatedPlayers,
        claim: null,
        phase: isLastRound ? "finished" : "round_result",
        lastRoundOutcome: {
          roundNumber: room.currentRound,
          promptText: room.currentPrompt?.text ?? "",
          winnerId: claim.playerId,
          winnerName: claim.playerName,
          snapshotDataUrl: claim.snapshotDataUrl,
          reason: "accepted",
        },
        updatedAt: now,
      });
      return;
    }

    // Rejected
    if (room.settings.onRejectBehavior === "resume") {
      tx.update(roomRef, {
        phase: "active",
        claim: null,
        lastRejectedNotice: {
          playerName: claim.playerName,
          at: now,
        },
        updatedAt: now,
      });
    } else {
      tx.update(roomRef, {
        claim: null,
        phase: isLastRound ? "finished" : "round_result",
        lastRoundOutcome: {
          roundNumber: room.currentRound,
          promptText: room.currentPrompt?.text ?? "",
          winnerId: null,
          winnerName: null,
          snapshotDataUrl: null,
          reason: "rejected_skip",
        },
        updatedAt: now,
      });
    }
  });
}

export async function skipRound(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (room.hostId !== params.hostId) return;
    if (room.phase !== "active" && room.phase !== "reviewing") return;

    const isLastRound = room.currentRound >= room.settings.totalRounds;
    const now = Date.now();

    tx.update(roomRef, {
      claim: null,
      phase: isLastRound ? "finished" : "round_result",
      lastRoundOutcome: {
        roundNumber: room.currentRound,
        promptText: room.currentPrompt?.text ?? "",
        winnerId: null,
        winnerName: null,
        snapshotDataUrl: null,
        reason: "skipped",
      },
      updatedAt: now,
    });
  });
}

export async function startNextRound(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (room.hostId !== params.hostId || room.phase !== "round_result") return;

    const now = Date.now();
    if (room.currentRound >= room.settings.totalRounds) {
      tx.update(roomRef, {
        phase: "finished",
        updatedAt: now,
      });
      return;
    }

    const { prompt, nextUsedIds } = pickRandomUnusedPrompt(
      room.usedPromptIds ?? []
    );

    tx.update(roomRef, {
      phase: "countdown",
      currentRound: room.currentRound + 1,
      currentPrompt: prompt,
      usedPromptIds: nextUsedIds,
      countdownStartedAt: now,
      roundStartedAt: null,
      claim: null,
      lastRejectedNotice: null,
      updatedAt: now,
    });
  });
}

export async function returnToLobby(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomData;
    if (room.hostId !== params.hostId) return;

    const resetPlayers: Record<string, Player> = {};
    for (const [id, player] of Object.entries(room.players)) {
      resetPlayers[id] = { ...player, score: 0 };
    }

    tx.update(roomRef, {
      players: resetPlayers,
      phase: "lobby",
      currentRound: 0,
      currentPrompt: null,
      countdownStartedAt: null,
      roundStartedAt: null,
      claim: null,
      lastRejectedNotice: null,
      lastRoundOutcome: null,
      updatedAt: Date.now(),
    });
  });
}
