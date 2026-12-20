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
import { pickRandomMeenAktharQuestion } from "@/lib/meenAktharData";
import { pickRandomBaraTopic } from "@/lib/baraData";
import type {
  BaraState,
  GameId,
  JibhaState,
  MeenAktharState,
  Player,
  RejectBehavior,
  RoomGameState,
  RoomMeta,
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

function getGameStateRef(roomCode: string) {
  return doc(
    getFirebaseDb(),
    "rooms",
    normalizeRoomCode(roomCode),
    "state",
    "current"
  );
}

export function createInitialJibhaState(): JibhaState {
  return {
    phase: "lobby",
    currentRound: 0,
    currentPrompt: null,
    usedPromptIds: [],
    countdownStartedAt: null,
    roundStartedAt: null,
    claim: null,
    lastRejectedNotice: null,
    lastRoundOutcome: null,
  };
}

export function createInitialMeenAktharState(): MeenAktharState {
  return {
    phase: "lobby",
    currentRound: 0,
    currentQuestion: null,
    usedQuestionIds: [],
    votes: {},
    winnerIds: [],
    voteCounts: {},
  };
}

export function createInitialBaraState(): BaraState {
  return {
    phase: "lobby",
    currentRound: 0,
    topic: null,
    usedTopicIds: [],
    outsiderId: null,
    readyPlayerIds: [],
    votes: {},
    outsiderGuess: null,
    summary: null,
  };
}

export function createInitialGameState(activeGame: GameId = "jibha"): RoomGameState {
  return {
    activeGame,
    jibha: createInitialJibhaState(),
    meenAkthar: createInitialMeenAktharState(),
    bara: createInitialBaraState(),
    updatedAt: Date.now(),
  };
}

function pickAvatarColor(existingPlayers: Record<string, Player>): string {
  const used = new Set(Object.values(existingPlayers).map((p) => p.avatarColor));
  for (const color of PLAYER_COLORS) {
    if (!used.has(color)) return color;
  }
  return PLAYER_COLORS[Object.keys(existingPlayers).length % PLAYER_COLORS.length];
}

function resetPlayerScores(
  players: Record<string, Player>
): Record<string, Player> {
  const next: Record<string, Player> = {};
  for (const [id, player] of Object.entries(players)) {
    next[id] = { ...player, score: 0 };
  }
  return next;
}

// =========================================================================
// Room Meta & Separate Subscriptions (Split to avoid camera grid re-renders)
// =========================================================================

export async function createRoom(params: {
  playerId: string;
  playerName: string;
  activeGame?: GameId;
  totalRounds?: number;
  onRejectBehavior?: RejectBehavior;
}): Promise<string> {
  const db = getFirebaseDb();
  const trimmedName = params.playerName.trim();
  if (!trimmedName) {
    throw new Error("يرجى إدخال اسمك أولاً");
  }

  const activeGame: GameId = params.activeGame ?? "jibha";

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const roomRef = doc(db, "rooms", code);
    const stateRef = doc(db, "rooms", code, "state", "current");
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

      const newRoom: RoomMeta = {
        code,
        hostId: params.playerId,
        activeGame,
        settings: {
          totalRounds: params.totalRounds ?? DEFAULT_ROUNDS,
          onRejectBehavior: params.onRejectBehavior ?? "resume",
        },
        players: {
          [params.playerId]: hostPlayer,
        },
        kickedPlayerIds: [],
        createdAt: now,
        updatedAt: now,
      };

      tx.set(roomRef, newRoom);
      tx.set(stateRef, createInitialGameState(activeGame));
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
}): Promise<RoomMeta> {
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

    const raw = snap.data() as Partial<RoomMeta>;
    const room: RoomMeta = {
      code: raw.code ?? code,
      hostId: raw.hostId ?? "",
      activeGame: raw.activeGame ?? "jibha",
      settings: raw.settings ?? {
        totalRounds: DEFAULT_ROUNDS,
        onRejectBehavior: "resume",
      },
      players: raw.players ?? {},
      kickedPlayerIds: raw.kickedPlayerIds ?? [],
      createdAt: raw.createdAt ?? Date.now(),
      updatedAt: raw.updatedAt ?? Date.now(),
    };
    const now = Date.now();

    if (room.kickedPlayerIds.includes(params.playerId)) {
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

export function subscribeToRoomMeta(
  roomCode: string,
  onData: (room: RoomMeta | null) => void,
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
      const raw = snap.data() as Partial<RoomMeta>;
      onData({
        code: raw.code ?? normalizeRoomCode(roomCode),
        hostId: raw.hostId ?? "",
        activeGame: raw.activeGame ?? "jibha",
        settings: raw.settings ?? {
          totalRounds: DEFAULT_ROUNDS,
          onRejectBehavior: "resume",
        },
        players: raw.players ?? {},
        kickedPlayerIds: raw.kickedPlayerIds ?? [],
        createdAt: raw.createdAt ?? Date.now(),
        updatedAt: raw.updatedAt ?? Date.now(),
      });
    },
    (err) => onError(err)
  );
}

export function subscribeToGameState(
  roomCode: string,
  onData: (state: RoomGameState) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const stateRef = getGameStateRef(roomCode);
  return onSnapshot(
    stateRef,
    (snap) => {
      if (!snap.exists()) {
        onData(createInitialGameState("jibha"));
        return;
      }
      const raw = snap.data() as Partial<RoomGameState>;
      onData({
        activeGame: raw.activeGame ?? "jibha",
        jibha: raw.jibha ?? createInitialJibhaState(),
        meenAkthar: raw.meenAkthar ?? createInitialMeenAktharState(),
        bara: raw.bara ?? createInitialBaraState(),
        updatedAt: raw.updatedAt ?? Date.now(),
      });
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
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    if (!room.players[params.playerId]) return;

    const remainingPlayers = { ...room.players };
    delete remainingPlayers[params.playerId];

    const remainingList = Object.values(remainingPlayers).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );

    if (remainingList.length === 0) {
      tx.delete(roomRef);
      if (stateSnap.exists()) tx.delete(stateRef);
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

    const now = Date.now();
    tx.update(roomRef, {
      players: remainingPlayers,
      hostId: nextHostId,
      updatedAt: now,
    });

    if (stateSnap.exists()) {
      const state = stateSnap.data() as RoomGameState;
      if (state.jibha?.phase === "reviewing" && state.jibha.claim) {
        if (state.jibha.claim.playerId === params.playerId) {
          tx.update(stateRef, {
            "jibha.phase": "active",
            "jibha.claim": null,
            updatedAt: now,
          });
        } else if (state.jibha.claim.votes[params.playerId]) {
          const nextVotes = { ...state.jibha.claim.votes };
          delete nextVotes[params.playerId];
          tx.update(stateRef, {
            "jibha.claim.votes": nextVotes,
            updatedAt: now,
          });
        }
      }
    }
  });
}

export async function kickPlayer(params: {
  roomCode: string;
  hostId: string;
  targetPlayerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    if (room.hostId !== params.hostId) {
      throw new Error("فقط المضيف يمكنه طرد اللاعبين.");
    }
    if (params.targetPlayerId === params.hostId) return;

    const remainingPlayers = { ...room.players };
    delete remainingPlayers[params.targetPlayerId];

    const kickedPlayerIds = Array.from(
      new Set([...(room.kickedPlayerIds ?? []), params.targetPlayerId])
    );

    const now = Date.now();
    tx.update(roomRef, {
      players: remainingPlayers,
      kickedPlayerIds,
      updatedAt: now,
    });

    if (stateSnap.exists()) {
      const state = stateSnap.data() as RoomGameState;
      if (state.jibha?.phase === "reviewing" && state.jibha.claim) {
        if (state.jibha.claim.playerId === params.targetPlayerId) {
          tx.update(stateRef, {
            "jibha.phase": "active",
            "jibha.claim": null,
            updatedAt: now,
          });
        } else if (state.jibha.claim.votes[params.targetPlayerId]) {
          const nextVotes = { ...state.jibha.claim.votes };
          delete nextVotes[params.targetPlayerId];
          tx.update(stateRef, {
            "jibha.claim.votes": nextVotes,
            updatedAt: now,
          });
        }
      }
    }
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

/**
 * Seamlessly switches activeGame in the unified room without touching
 * players, room code, or WebRTC streams!
 */
export async function switchActiveGame(params: {
  roomCode: string;
  hostId: string;
  nextGame: GameId;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    if (room.hostId !== params.hostId) {
      throw new Error("فقط المضيف يمكنه تغيير اللعبة.");
    }

    const prevState = stateSnap.exists()
      ? (stateSnap.data() as RoomGameState)
      : createInitialGameState(params.nextGame);

    const now = Date.now();
    tx.update(roomRef, {
      activeGame: params.nextGame,
      players: resetPlayerScores(room.players),
      updatedAt: now,
    });

    // Preserve used pools across the session while resetting all game phases cleanly to lobby
    tx.set(stateRef, {
      activeGame: params.nextGame,
      jibha: {
        ...createInitialJibhaState(),
        usedPromptIds: prevState.jibha?.usedPromptIds ?? [],
      },
      meenAkthar: {
        ...createInitialMeenAktharState(),
        usedQuestionIds: prevState.meenAkthar?.usedQuestionIds ?? [],
      },
      bara: {
        ...createInitialBaraState(),
        usedTopicIds: prevState.bara?.usedTopicIds ?? [],
      },
      updatedAt: now,
    } satisfies RoomGameState);
  });
}

export async function returnToLobby(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    if (room.hostId !== params.hostId) return;

    const prevState = stateSnap.exists()
      ? (stateSnap.data() as RoomGameState)
      : createInitialGameState(room.activeGame);
    const now = Date.now();

    tx.update(roomRef, {
      players: resetPlayerScores(room.players),
      updatedAt: now,
    });

    tx.set(stateRef, {
      activeGame: room.activeGame,
      jibha: {
        ...createInitialJibhaState(),
        usedPromptIds: prevState.jibha?.usedPromptIds ?? [],
      },
      meenAkthar: {
        ...createInitialMeenAktharState(),
        usedQuestionIds: prevState.meenAkthar?.usedQuestionIds ?? [],
      },
      bara: {
        ...createInitialBaraState(),
        usedTopicIds: prevState.bara?.usedTopicIds ?? [],
      },
      updatedAt: now,
    } satisfies RoomGameState);
  });
}

// =========================================================================
// Game 1: جِيبها (Jibha)
// =========================================================================

export async function startGame(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists()) throw new Error("الغرفة غير موجودة.");

    const room = roomSnap.data() as RoomMeta;
    if (room.hostId !== params.hostId) {
      throw new Error("فقط المضيف يمكنه بدء اللعبة.");
    }

    const prevState = stateSnap.exists()
      ? (stateSnap.data() as RoomGameState)
      : createInitialGameState(room.activeGame);
    const now = Date.now();

    tx.update(roomRef, {
      players: resetPlayerScores(room.players),
      updatedAt: now,
    });

    if (room.activeGame === "meen_akthar") {
      const { question, nextUsedIds } = pickRandomMeenAktharQuestion(
        prevState.meenAkthar?.usedQuestionIds ?? []
      );
      tx.set(stateRef, {
        ...prevState,
        activeGame: "meen_akthar",
        meenAkthar: {
          phase: "voting",
          currentRound: 1,
          currentQuestion: question,
          usedQuestionIds: nextUsedIds,
          votes: {},
          winnerIds: [],
          voteCounts: {},
        },
        updatedAt: now,
      });
      return;
    }

    if (room.activeGame === "bara") {
      const { topic, nextUsedIds } = pickRandomBaraTopic(
        prevState.bara?.usedTopicIds ?? []
      );
      const playerIds = Object.keys(room.players);
      const outsiderId =
        playerIds[Math.floor(Math.random() * playerIds.length)] ?? null;

      tx.set(stateRef, {
        ...prevState,
        activeGame: "bara",
        bara: {
          phase: "reveal_roles",
          currentRound: 1,
          topic,
          usedTopicIds: nextUsedIds,
          outsiderId,
          readyPlayerIds: [],
          votes: {},
          outsiderGuess: null,
          summary: null,
        },
        updatedAt: now,
      });
      return;
    }

    // Default: Jibha
    const { prompt, nextUsedIds } = pickRandomUnusedPrompt(
      prevState.jibha?.usedPromptIds ?? []
    );

    tx.set(stateRef, {
      ...prevState,
      activeGame: "jibha",
      jibha: {
        phase: "countdown",
        currentRound: 1,
        currentPrompt: prompt,
        usedPromptIds: nextUsedIds,
        countdownStartedAt: now,
        roundStartedAt: null,
        claim: null,
        lastRejectedNotice: null,
        lastRoundOutcome: null,
      },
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
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (room.hostId !== params.hostId || state.jibha.phase !== "countdown") {
      return;
    }

    const now = Date.now();
    tx.update(stateRef, {
      "jibha.phase": "active",
      "jibha.roundStartedAt": now,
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
  const stateRef = getGameStateRef(params.roomCode);

  return runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) {
      return { claimed: false };
    }

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const player = room.players[params.playerId];
    if (!player) return { claimed: false };

    if (state.jibha.phase !== "active" || state.jibha.claim !== null) {
      return {
        claimed: false,
        existingClaimant: state.jibha.claim?.playerName,
      };
    }

    const now = Date.now();
    tx.update(stateRef, {
      "jibha.phase": "reviewing",
      "jibha.claim": {
        playerId: player.id,
        playerName: player.name,
        snapshotDataUrl: params.snapshotDataUrl,
        claimedAt: now,
        votes: {},
        varRequestedBy: null,
      },
      "jibha.lastRejectedNotice": null,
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
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const player = room.players[params.playerId];
    if (!player || state.jibha.phase !== "reviewing" || !state.jibha.claim) {
      return;
    }

    tx.update(stateRef, {
      "jibha.claim.varRequestedBy": player.name,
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
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const jibha = state.jibha;

    if (jibha.phase !== "reviewing" || !jibha.claim) return;
    if (!room.players[params.voterId]) return;

    const claim = jibha.claim;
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
      tx.update(stateRef, {
        "jibha.claim.votes": nextVotes,
        updatedAt: now,
      });
      return;
    }

    const isLastRound = jibha.currentRound >= room.settings.totalRounds;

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
        updatedAt: now,
      });

      tx.update(stateRef, {
        "jibha.claim": null,
        "jibha.phase": isLastRound ? "finished" : "round_result",
        "jibha.lastRoundOutcome": {
          roundNumber: jibha.currentRound,
          promptText: jibha.currentPrompt?.text ?? "",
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
      tx.update(stateRef, {
        "jibha.phase": "active",
        "jibha.claim": null,
        "jibha.lastRejectedNotice": {
          playerName: claim.playerName,
          at: now,
        },
        updatedAt: now,
      });
    } else {
      tx.update(stateRef, {
        "jibha.claim": null,
        "jibha.phase": isLastRound ? "finished" : "round_result",
        "jibha.lastRoundOutcome": {
          roundNumber: jibha.currentRound,
          promptText: jibha.currentPrompt?.text ?? "",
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
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (room.hostId !== params.hostId) return;
    if (state.jibha.phase !== "active" && state.jibha.phase !== "reviewing") {
      return;
    }

    const isLastRound = state.jibha.currentRound >= room.settings.totalRounds;
    const now = Date.now();

    tx.update(stateRef, {
      "jibha.claim": null,
      "jibha.phase": isLastRound ? "finished" : "round_result",
      "jibha.lastRoundOutcome": {
        roundNumber: state.jibha.currentRound,
        promptText: state.jibha.currentPrompt?.text ?? "",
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
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (room.hostId !== params.hostId || state.jibha.phase !== "round_result") {
      return;
    }

    const now = Date.now();
    if (state.jibha.currentRound >= room.settings.totalRounds) {
      tx.update(stateRef, {
        "jibha.phase": "finished",
        updatedAt: now,
      });
      return;
    }

    const { prompt, nextUsedIds } = pickRandomUnusedPrompt(
      state.jibha.usedPromptIds ?? []
    );

    tx.update(stateRef, {
      "jibha.phase": "countdown",
      "jibha.currentRound": state.jibha.currentRound + 1,
      "jibha.currentPrompt": prompt,
      "jibha.usedPromptIds": nextUsedIds,
      "jibha.countdownStartedAt": now,
      "jibha.roundStartedAt": null,
      "jibha.claim": null,
      "jibha.lastRejectedNotice": null,
      updatedAt: now,
    });
  });
}

// =========================================================================
// Game 2: مين أكثر (Meen Akthar)
// =========================================================================

function tallyMeenAktharVotes(
  votes: Record<string, string>,
  playerIds: string[]
): { voteCounts: Record<string, number>; winnerIds: string[] } {
  const voteCounts: Record<string, number> = {};
  for (const pid of playerIds) voteCounts[pid] = 0;

  for (const targetId of Object.values(votes)) {
    if (targetId in voteCounts) {
      voteCounts[targetId] += 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const winnerIds =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([pid]) => pid)
      : [];

  return { voteCounts, winnerIds };
}

export async function castMeenAktharVote(params: {
  roomCode: string;
  voterId: string;
  targetPlayerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (state.meenAkthar.phase !== "voting") return;
    if (!room.players[params.voterId] || !room.players[params.targetPlayerId]) {
      return;
    }

    const nextVotes = {
      ...state.meenAkthar.votes,
      [params.voterId]: params.targetPlayerId,
    };

    const playerIds = Object.keys(room.players);
    const allVoted = playerIds.every((pid) => Boolean(nextVotes[pid]));
    const now = Date.now();

    if (!allVoted) {
      tx.update(stateRef, {
        "meenAkthar.votes": nextVotes,
        updatedAt: now,
      });
      return;
    }

    const { voteCounts, winnerIds } = tallyMeenAktharVotes(nextVotes, playerIds);
    const updatedPlayers = { ...room.players };
    for (const wid of winnerIds) {
      if (updatedPlayers[wid]) {
        updatedPlayers[wid] = {
          ...updatedPlayers[wid],
          score: updatedPlayers[wid].score + 1,
        };
      }
    }

    tx.update(roomRef, {
      players: updatedPlayers,
      updatedAt: now,
    });

    tx.update(stateRef, {
      "meenAkthar.votes": nextVotes,
      "meenAkthar.voteCounts": voteCounts,
      "meenAkthar.winnerIds": winnerIds,
      "meenAkthar.phase": "reveal",
      updatedAt: now,
    });
  });
}

export async function revealMeenAktharEarly(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (room.hostId !== params.hostId || state.meenAkthar.phase !== "voting") {
      return;
    }

    const playerIds = Object.keys(room.players);
    const { voteCounts, winnerIds } = tallyMeenAktharVotes(
      state.meenAkthar.votes,
      playerIds
    );
    const updatedPlayers = { ...room.players };
    for (const wid of winnerIds) {
      if (updatedPlayers[wid]) {
        updatedPlayers[wid] = {
          ...updatedPlayers[wid],
          score: updatedPlayers[wid].score + 1,
        };
      }
    }

    const now = Date.now();
    tx.update(roomRef, {
      players: updatedPlayers,
      updatedAt: now,
    });

    tx.update(stateRef, {
      "meenAkthar.voteCounts": voteCounts,
      "meenAkthar.winnerIds": winnerIds,
      "meenAkthar.phase": "reveal",
      updatedAt: now,
    });
  });
}

export async function nextMeenAktharRound(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (room.hostId !== params.hostId || state.meenAkthar.phase !== "reveal") {
      return;
    }

    const now = Date.now();
    if (state.meenAkthar.currentRound >= room.settings.totalRounds) {
      tx.update(stateRef, {
        "meenAkthar.phase": "finished",
        updatedAt: now,
      });
      return;
    }

    const { question, nextUsedIds } = pickRandomMeenAktharQuestion(
      state.meenAkthar.usedQuestionIds ?? []
    );

    tx.update(stateRef, {
      "meenAkthar.phase": "voting",
      "meenAkthar.currentRound": state.meenAkthar.currentRound + 1,
      "meenAkthar.currentQuestion": question,
      "meenAkthar.usedQuestionIds": nextUsedIds,
      "meenAkthar.votes": {},
      "meenAkthar.winnerIds": [],
      "meenAkthar.voteCounts": {},
      updatedAt: now,
    });
  });
}

// =========================================================================
// Game 3: برا السالفة (Bara Al-Salfa)
// =========================================================================

export async function markBaraRoleReady(params: {
  roomCode: string;
  playerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (state.bara.phase !== "reveal_roles" || !room.players[params.playerId]) {
      return;
    }

    const readySet = new Set([...state.bara.readyPlayerIds, params.playerId]);
    const allReady = Object.keys(room.players).every((pid) => readySet.has(pid));
    const now = Date.now();

    tx.update(stateRef, {
      "bara.readyPlayerIds": Array.from(readySet),
      "bara.phase": allReady ? "discussion" : "reveal_roles",
      updatedAt: now,
    });
  });
}

export async function advanceBaraPhase(params: {
  roomCode: string;
  hostId: string;
  targetPhase: "discussion" | "voting" | "outsider_guess";
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    if (room.hostId !== params.hostId) return;

    tx.update(stateRef, {
      "bara.phase": params.targetPhase,
      updatedAt: Date.now(),
    });
  });
}

export async function castBaraVote(params: {
  roomCode: string;
  voterId: string;
  suspectPlayerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (state.bara.phase !== "voting") return;
    if (!room.players[params.voterId] || !room.players[params.suspectPlayerId]) {
      return;
    }

    const nextVotes = {
      ...state.bara.votes,
      [params.voterId]: params.suspectPlayerId,
    };

    const allVoted = Object.keys(room.players).every((pid) =>
      Boolean(nextVotes[pid])
    );
    const now = Date.now();

    tx.update(stateRef, {
      "bara.votes": nextVotes,
      "bara.phase": allVoted ? "outsider_guess" : "voting",
      updatedAt: now,
    });
  });
}

export async function submitBaraOutsiderGuess(params: {
  roomCode: string;
  playerId: string;
  guessedWord: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const bara = state.bara;
    if (bara.phase !== "outsider_guess" || !bara.topic || !bara.outsiderId) {
      return;
    }

    const isOutsider = params.playerId === bara.outsiderId;
    const isHost = params.playerId === room.hostId;
    if (!isOutsider && !isHost) return;

    const outsiderId = bara.outsiderId;
    const outsiderName = room.players[outsiderId]?.name ?? "اللاعب";

    // Count votes against each player
    const voteCounts: Record<string, number> = {};
    const correctVoterIds: string[] = [];

    for (const [voterId, suspectId] of Object.entries(bara.votes)) {
      voteCounts[suspectId] = (voteCounts[suspectId] ?? 0) + 1;
      if (voterId !== outsiderId && suspectId === outsiderId) {
        correctVoterIds.push(voterId);
      }
    }

    const maxVotes = Math.max(0, ...Object.values(voteCounts));
    const outsiderVotes = voteCounts[outsiderId] ?? 0;
    const caughtByVote = maxVotes > 0 && outsiderVotes === maxVotes;
    const outsiderRescued = params.guessedWord === bara.topic.word;

    const pointsAwarded: Record<string, number> = {};
    for (const vid of correctVoterIds) {
      pointsAwarded[vid] = (pointsAwarded[vid] ?? 0) + 1;
    }
    if (!caughtByVote) {
      pointsAwarded[outsiderId] = (pointsAwarded[outsiderId] ?? 0) + 1;
    }
    if (outsiderRescued) {
      pointsAwarded[outsiderId] = (pointsAwarded[outsiderId] ?? 0) + 2;
    }

    const updatedPlayers = { ...room.players };
    for (const [pid, pts] of Object.entries(pointsAwarded)) {
      if (updatedPlayers[pid]) {
        updatedPlayers[pid] = {
          ...updatedPlayers[pid],
          score: updatedPlayers[pid].score + pts,
        };
      }
    }

    const now = Date.now();
    tx.update(roomRef, {
      players: updatedPlayers,
      updatedAt: now,
    });

    tx.update(stateRef, {
      "bara.outsiderGuess": params.guessedWord,
      "bara.phase": "round_result",
      "bara.summary": {
        outsiderId,
        outsiderName,
        secretWord: bara.topic.word,
        category: bara.topic.category,
        caughtByVote,
        outsiderGuessedWord: params.guessedWord,
        outsiderRescued,
        correctVoterIds,
        pointsAwarded,
      },
      updatedAt: now,
    });
  });
}

export async function nextBaraRound(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists()) return;

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    if (room.hostId !== params.hostId || state.bara.phase !== "round_result") {
      return;
    }

    const now = Date.now();
    if (state.bara.currentRound >= room.settings.totalRounds) {
      tx.update(stateRef, {
        "bara.phase": "finished",
        updatedAt: now,
      });
      return;
    }

    const { topic, nextUsedIds } = pickRandomBaraTopic(
      state.bara.usedTopicIds ?? []
    );
    const playerIds = Object.keys(room.players);
    // Avoid picking the same outsider twice in a row when 2+ players exist
    const eligibleOutsiders =
      playerIds.length > 1
        ? playerIds.filter((id) => id !== state.bara.outsiderId)
        : playerIds;
    const outsiderId =
      eligibleOutsiders[Math.floor(Math.random() * eligibleOutsiders.length)] ??
      playerIds[0] ??
      null;

    tx.update(stateRef, {
      "bara.phase": "reveal_roles",
      "bara.currentRound": state.bara.currentRound + 1,
      "bara.topic": topic,
      "bara.usedTopicIds": nextUsedIds,
      "bara.outsiderId": outsiderId,
      "bara.readyPlayerIds": [],
      "bara.votes": {},
      "bara.outsiderGuess": null,
      "bara.summary": null,
      updatedAt: now,
    });
  });
}
