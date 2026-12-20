import {
  doc,
  getDoc,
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
import {
  advanceTurnIndex,
  canPlayUnoCard,
  createShuffledUnoDeck,
  drawFromDeck,
  isWildCard,
  UNO_COLOR_LABELS,
} from "@/lib/unoEngine";
import {
  applyJackarooMove,
  createInitialMarbles,
  createShuffledJackarooDeck,
  drawJackarooCards,
  getPartnerSeat,
  type JackarooMove,
} from "@/lib/jackarooEngine";
import type {
  BaraState,
  GameId,
  JackarooCard,
  JackarooDeckDoc,
  JackarooHandDoc,
  JackarooMode,
  JackarooState,
  JibhaState,
  MeenAktharState,
  Player,
  RejectBehavior,
  RoomGameState,
  RoomMeta,
  RoomSettings,
  UnoCard,
  UnoColor,
  UnoDeckDoc,
  UnoHandDoc,
  UnoState,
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

function getUnoHandRef(roomCode: string, playerId: string) {
  return doc(
    getFirebaseDb(),
    "rooms",
    normalizeRoomCode(roomCode),
    "unoHands",
    playerId
  );
}

function getUnoDeckRef(roomCode: string) {
  return doc(
    getFirebaseDb(),
    "rooms",
    normalizeRoomCode(roomCode),
    "unoDeck",
    "current"
  );
}

function getJackarooHandRef(roomCode: string, playerId: string) {
  return doc(
    getFirebaseDb(),
    "rooms",
    normalizeRoomCode(roomCode),
    "jackarooHands",
    playerId
  );
}

function getJackarooDeckRef(roomCode: string) {
  return doc(
    getFirebaseDb(),
    "rooms",
    normalizeRoomCode(roomCode),
    "jackarooDeck",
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

export function createInitialUnoState(openWeaponStacking = true): UnoState {
  return {
    phase: "lobby",
    roundNumber: 0,
    playerOrder: [],
    currentTurnIndex: 0,
    direction: 1,
    activeColor: "red",
    discardTop: null,
    drawPileCount: 0,
    handCounts: {},
    pendingDraw: 0,
    rules: { openWeaponStacking },
    drawnPlayableCardId: null,
    unoVulnerablePlayerId: null,
    unoSafePlayerIds: [],
    lastActionText: null,
    lastEvent: null,
    winnerId: null,
    winnerName: null,
  };
}

export function createInitialJackarooState(
  mode: JackarooMode = "teams",
  includeJokers = true
): JackarooState {
  return {
    phase: "lobby",
    roundNumber: 0,
    rules: {
      mode,
      includeJokers,
      allowSwapProtected: true,
      fourDirection: "backward_only",
    },
    seatOrder: [],
    currentTurnSeat: 0,
    marbles: createInitialMarbles(),
    discardTop: null,
    drawPileCount: 0,
    handCounts: {},
    exchangePicks: {},
    lastActionText: null,
    lastEvent: null,
    winnerLabel: null,
    winnerPlayerIds: [],
  };
}

export function createInitialGameState(
  activeGame: GameId = "jibha",
  openWeaponStacking = true,
  jackarooMode: JackarooMode = "teams",
  jackarooIncludeJokers = true
): RoomGameState {
  return {
    activeGame,
    jibha: createInitialJibhaState(),
    meenAkthar: createInitialMeenAktharState(),
    bara: createInitialBaraState(),
    uno: createInitialUnoState(openWeaponStacking),
    jackaroo: createInitialJackarooState(jackarooMode, jackarooIncludeJokers),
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
  unoOpenWeaponStacking?: boolean;
  jackarooMode?: JackarooMode;
  jackarooIncludeJokers?: boolean;
}): Promise<string> {
  const db = getFirebaseDb();
  const trimmedName = params.playerName.trim();
  if (!trimmedName) {
    throw new Error("يرجى إدخال اسمك أولاً");
  }

  const activeGame: GameId = params.activeGame ?? "jibha";
  const openWeaponStacking = params.unoOpenWeaponStacking ?? true;
  const jackarooMode: JackarooMode = params.jackarooMode ?? "teams";
  const jackarooIncludeJokers = params.jackarooIncludeJokers ?? true;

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
          unoOpenWeaponStacking: openWeaponStacking,
          jackarooMode,
          jackarooIncludeJokers,
        },
        players: {
          [params.playerId]: hostPlayer,
        },
        kickedPlayerIds: [],
        createdAt: now,
        updatedAt: now,
      };

      tx.set(roomRef, newRoom);
      tx.set(
        stateRef,
        createInitialGameState(
          activeGame,
          openWeaponStacking,
          jackarooMode,
          jackarooIncludeJokers
        )
      );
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
        uno: raw.uno ?? createInitialUnoState(true),
        jackaroo: raw.jackaroo ?? createInitialJackarooState("teams", true),
        updatedAt: raw.updatedAt ?? Date.now(),
      });
    },
    (err) => onError(err)
  );
}

/**
 * Independent subscription ONLY to the current player's private Jackaroo hand (`rooms/{code}/jackarooHands/{playerId}`).
 */
export function subscribeToJackarooHand(
  roomCode: string,
  playerId: string,
  onData: (cards: JackarooCard[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const handRef = getJackarooHandRef(roomCode, playerId);
  return onSnapshot(
    handRef,
    (snap) => {
      if (!snap.exists()) {
        onData([]);
        return;
      }
      const data = snap.data() as Partial<JackarooHandDoc>;
      onData(Array.isArray(data.cards) ? data.cards : []);
    },
    (err) => onError(err)
  );
}

/**
 * Independent subscription ONLY to the current player's private UNO hand (`rooms/{code}/unoHands/{playerId}`).
 */
export function subscribeToUnoHand(
  roomCode: string,
  playerId: string,
  onData: (cards: UnoCard[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const handRef = getUnoHandRef(roomCode, playerId);
  return onSnapshot(
    handRef,
    (snap) => {
      if (!snap.exists()) {
        onData([]);
        return;
      }
      const data = snap.data() as Partial<UnoHandDoc>;
      onData(Array.isArray(data.cards) ? data.cards : []);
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
    const remainingHumans = remainingList.filter((p) => !p.isBot);

    if (remainingHumans.length === 0) {
      tx.delete(roomRef);
      if (stateSnap.exists()) tx.delete(stateRef);
      return;
    }

    let nextHostId = room.hostId;
    if (room.hostId === params.playerId) {
      const promoted = remainingHumans[0];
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
      if (state.uno?.phase === "playing" && state.uno.playerOrder.includes(params.playerId)) {
        const nextOrder = state.uno.playerOrder.filter((id) => id !== params.playerId);
        const nextTurnIndex =
          nextOrder.length > 0 ? state.uno.currentTurnIndex % nextOrder.length : 0;
        const nextHandCounts = { ...state.uno.handCounts };
        delete nextHandCounts[params.playerId];
        tx.update(stateRef, {
          "uno.playerOrder": nextOrder,
          "uno.currentTurnIndex": nextTurnIndex,
          "uno.handCounts": nextHandCounts,
          "uno.drawnPlayableCardId": null,
          "uno.unoVulnerablePlayerId":
            state.uno.unoVulnerablePlayerId === params.playerId
              ? null
              : state.uno.unoVulnerablePlayerId,
          updatedAt: now,
        });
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
      if (state.uno?.phase === "playing" && state.uno.playerOrder.includes(params.targetPlayerId)) {
        const nextOrder = state.uno.playerOrder.filter((id) => id !== params.targetPlayerId);
        const nextTurnIndex =
          nextOrder.length > 0 ? state.uno.currentTurnIndex % nextOrder.length : 0;
        const nextHandCounts = { ...state.uno.handCounts };
        delete nextHandCounts[params.targetPlayerId];
        tx.update(stateRef, {
          "uno.playerOrder": nextOrder,
          "uno.currentTurnIndex": nextTurnIndex,
          "uno.handCounts": nextHandCounts,
          "uno.drawnPlayableCardId": null,
          "uno.unoVulnerablePlayerId":
            state.uno.unoVulnerablePlayerId === params.targetPlayerId
              ? null
              : state.uno.unoVulnerablePlayerId,
          updatedAt: now,
        });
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
    // Keep bots for UNO and Jackaroo; strip bots automatically if switching to a camera-only game
    const supportsBots =
      params.nextGame === "uno" || params.nextGame === "jackaroo";
    const filteredPlayers: Record<string, Player> = {};
    for (const [id, p] of Object.entries(room.players)) {
      if (supportsBots || !p.isBot) {
        filteredPlayers[id] = { ...p, score: 0 };
      }
    }

    tx.update(roomRef, {
      activeGame: params.nextGame,
      players: filteredPlayers,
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
      uno: createInitialUnoState(room.settings.unoOpenWeaponStacking ?? true),
      jackaroo: createInitialJackarooState(
        room.settings.jackarooMode ?? "teams",
        room.settings.jackarooIncludeJokers ?? true
      ),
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
      uno: createInitialUnoState(room.settings.unoOpenWeaponStacking ?? true),
      jackaroo: createInitialJackarooState(
        room.settings.jackarooMode ?? "teams",
        room.settings.jackarooIncludeJokers ?? true
      ),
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

    if (room.activeGame === "jackaroo") {
      // Auto-fill up to 4 seats with smart bots so all 4 Jackaroo tracks & 2v2 teams work seamlessly
      const playersWithFill: Record<string, Player> = resetPlayerScores(
        room.players
      );
      let existingList = Object.values(playersWithFill).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      let botSeq = 1;
      while (existingList.length < MAX_PLAYERS) {
        const existingNames = new Set(existingList.map((p) => p.name));
        let botName = `بوت ${botSeq}`;
        while (existingNames.has(botName)) {
          botSeq++;
          botName = `بوت ${botSeq}`;
        }
        const botId = `bot_${now.toString(36)}_${botSeq}_${Math.random().toString(36).slice(2, 4)}`;
        const bot: Player = {
          id: botId,
          name: botName,
          isHost: false,
          isBot: true,
          score: 0,
          joinedAt: now + botSeq,
          avatarColor: pickAvatarColor(playersWithFill),
        };
        playersWithFill[botId] = bot;
        existingList = Object.values(playersWithFill).sort(
          (a, b) => a.joinedAt - b.joinedAt
        );
        botSeq++;
      }

      const seatOrder = existingList.slice(0, 4).map((p) => p.id);
      const mode: JackarooMode = room.settings.jackarooMode ?? "teams";
      const includeJokers = room.settings.jackarooIncludeJokers ?? true;
      const deck = createShuffledJackarooDeck(includeJokers);
      const handCounts: Record<string, number> = {};

      for (const pid of seatOrder) {
        const hand = deck.splice(0, 4);
        handCounts[pid] = hand.length;
        tx.set(getJackarooHandRef(params.roomCode, pid), {
          cards: hand,
          updatedAt: now,
        } satisfies JackarooHandDoc);
      }

      tx.set(getJackarooDeckRef(params.roomCode), {
        drawPile: deck,
        buriedDiscard: [],
        updatedAt: now,
      } satisfies JackarooDeckDoc);

      tx.update(roomRef, {
        players: playersWithFill,
        updatedAt: now,
      });

      tx.set(stateRef, {
        ...prevState,
        activeGame: "jackaroo",
        jackaroo: {
          phase: "exchange",
          roundNumber: 1,
          rules: {
            mode,
            includeJokers,
            allowSwapProtected: true,
            fourDirection: "backward_only",
          },
          seatOrder,
          currentTurnSeat: 0,
          marbles: createInitialMarbles(),
          discardTop: null,
          drawPileCount: deck.length,
          handCounts,
          exchangePicks: {},
          lastActionText:
            mode === "teams"
              ? "🔀 مرحلة التبديل: اختر ورقة لتبديلها مع شريكك المقابل!"
              : "🔀 مرحلة التبديل: اختر ورقة لتمريرها للاعب التالي!",
          lastEvent: {
            id: `ev_${now}_deal`,
            type: "deal",
            dealCount: 4,
          },
          winnerLabel: null,
          winnerPlayerIds: [],
        } satisfies JackarooState,
        updatedAt: now,
      });
      return;
    }

    tx.update(roomRef, {
      players: resetPlayerScores(room.players),
      updatedAt: now,
    });

    if (room.activeGame === "uno") {
      const playerOrder = Object.values(room.players)
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((p) => p.id);
      const deck = createShuffledUnoDeck();
      const handCounts: Record<string, number> = {};

      for (const pid of playerOrder) {
        const hand = deck.splice(0, 7);
        handCounts[pid] = hand.length;
        tx.set(getUnoHandRef(params.roomCode, pid), {
          cards: hand,
          updatedAt: now,
        } satisfies UnoHandDoc);
      }

      // Pick a clean non-wild number card as the opening discard
      let openIdx = deck.findIndex(
        (c) =>
          c.color !== "wild" &&
          c.value !== "skip" &&
          c.value !== "reverse" &&
          c.value !== "draw2"
      );
      if (openIdx === -1) openIdx = 0;
      const [openingCard] = deck.splice(openIdx, 1);
      const activeColor: UnoColor =
        openingCard && openingCard.color !== "wild" ? openingCard.color : "red";

      tx.set(getUnoDeckRef(params.roomCode), {
        drawPile: deck,
        buriedDiscard: [],
        updatedAt: now,
      } satisfies UnoDeckDoc);

      tx.set(stateRef, {
        ...prevState,
        activeGame: "uno",
        uno: {
          phase: "playing",
          roundNumber: 1,
          playerOrder,
          currentTurnIndex: 0,
          direction: 1,
          activeColor,
          discardTop: openingCard ?? null,
          drawPileCount: deck.length,
          handCounts,
          pendingDraw: 0,
          rules: {
            openWeaponStacking: room.settings.unoOpenWeaponStacking ?? true,
          },
          drawnPlayableCardId: null,
          unoVulnerablePlayerId: null,
          unoSafePlayerIds: [],
          lastActionText: "🃏 بدأت جولة أونو! دور اللاعب الأول",
          winnerId: null,
          winnerName: null,
        },
        updatedAt: now,
      });
      return;
    }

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

// =========================================================================
// Game 4: أونو - UNO (Private hands in rooms/{code}/unoHands/{playerId})
// =========================================================================

export async function startNextUnoRound(params: {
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

    const now = Date.now();
    const playerOrder = Object.values(room.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => p.id);
    const deck = createShuffledUnoDeck();
    const handCounts: Record<string, number> = {};

    for (const pid of playerOrder) {
      const hand = deck.splice(0, 7);
      handCounts[pid] = hand.length;
      tx.set(getUnoHandRef(params.roomCode, pid), {
        cards: hand,
        updatedAt: now,
      } satisfies UnoHandDoc);
    }

    let openIdx = deck.findIndex(
      (c) =>
        c.color !== "wild" &&
        c.value !== "skip" &&
        c.value !== "reverse" &&
        c.value !== "draw2"
    );
    if (openIdx === -1) openIdx = 0;
    const [openingCard] = deck.splice(openIdx, 1);
    const activeColor: UnoColor =
      openingCard && openingCard.color !== "wild" ? openingCard.color : "red";

    tx.set(getUnoDeckRef(params.roomCode), {
      drawPile: deck,
      buriedDiscard: [],
      updatedAt: now,
    } satisfies UnoDeckDoc);

    const nextRoundNum = (state.uno?.roundNumber ?? 0) + 1;
    tx.update(stateRef, {
      uno: {
        phase: "playing",
        roundNumber: nextRoundNum,
        playerOrder,
        currentTurnIndex: nextRoundNum % Math.max(1, playerOrder.length),
        direction: 1,
        activeColor,
        discardTop: openingCard ?? null,
        drawPileCount: deck.length,
        handCounts,
        pendingDraw: 0,
        rules: {
          openWeaponStacking: room.settings.unoOpenWeaponStacking ?? true,
        },
        drawnPlayableCardId: null,
        unoVulnerablePlayerId: null,
        unoSafePlayerIds: [],
        lastActionText: `🃏 بدأت الجولة ${nextRoundNum} من أونو!`,
        winnerId: null,
        winnerName: null,
      } satisfies UnoState,
      updatedAt: now,
    });
  });
}

export async function playUnoCard(params: {
  roomCode: string;
  playerId: string;
  cardId: string;
  chosenColor?: UnoColor;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);
  const deckRef = getUnoDeckRef(params.roomCode);
  const handRef = getUnoHandRef(params.roomCode, params.playerId);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap, deckSnap, handSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
      tx.get(deckRef),
      tx.get(handRef),
    ]);
    if (
      !roomSnap.exists() ||
      !stateSnap.exists() ||
      !deckSnap.exists() ||
      !handSnap.exists()
    ) {
      return;
    }

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const uno = state.uno;
    const deckDoc = deckSnap.data() as UnoDeckDoc;
    const handDoc = handSnap.data() as UnoHandDoc;

    if (uno.phase !== "playing") return;
    const currentPlayerId = uno.playerOrder[uno.currentTurnIndex];
    if (currentPlayerId !== params.playerId) return;

    const cardIndex = handDoc.cards.findIndex((c) => c.id === params.cardId);
    if (cardIndex === -1) return;
    const card = handDoc.cards[cardIndex];

    const legal = canPlayUnoCard({
      card,
      discardTop: uno.discardTop,
      activeColor: uno.activeColor,
      pendingDraw: uno.pendingDraw,
      drawnPlayableCardId: uno.drawnPlayableCardId,
    });
    if (!legal) return;

    const now = Date.now();
    const playerName = room.players[params.playerId]?.name ?? "اللاعب";
    const remainingCards = handDoc.cards.filter((c) => c.id !== card.id);
    const nextHandCounts = {
      ...uno.handCounts,
      [params.playerId]: remainingCards.length,
    };

    const nextBuried = uno.discardTop
      ? [...deckDoc.buriedDiscard, uno.discardTop]
      : [...deckDoc.buriedDiscard];

    tx.set(handRef, {
      cards: remainingCards,
      updatedAt: now,
    } satisfies UnoHandDoc);

    tx.set(deckRef, {
      drawPile: deckDoc.drawPile,
      buriedDiscard: nextBuried,
      updatedAt: now,
    } satisfies UnoDeckDoc);

    // Determine new activeColor
    const nextColor: UnoColor = isWildCard(card)
      ? params.chosenColor ?? uno.activeColor
      : card.color === "wild"
      ? uno.activeColor
      : card.color;

    // Check round win (0 cards left!)
    if (remainingCards.length === 0) {
      const updatedPlayers = { ...room.players };
      if (updatedPlayers[params.playerId]) {
        updatedPlayers[params.playerId] = {
          ...updatedPlayers[params.playerId],
          score: updatedPlayers[params.playerId].score + 1,
        };
      }

      tx.update(roomRef, {
        players: updatedPlayers,
        updatedAt: now,
      });

      tx.update(stateRef, {
        uno: {
          ...uno,
          phase: "round_result",
          activeColor: nextColor,
          discardTop: card,
          handCounts: nextHandCounts,
          pendingDraw: 0,
          drawnPlayableCardId: null,
          unoVulnerablePlayerId: null,
          unoSafePlayerIds: [],
          lastActionText: `🏆 ${playerName} أنهى أوراقه وفاز بالجولة!`,
          winnerId: params.playerId,
          winnerName: playerName,
        } satisfies UnoState,
        updatedAt: now,
      });
      return;
    }

    // UNO! safe / vulnerable tracking (window for previous player closes once a new play happens)
    let nextUnoSafe = uno.unoSafePlayerIds.filter((id) => id !== params.playerId);
    let nextVulnerable: string | null = null;

    if (remainingCards.length === 1) {
      if (uno.unoSafePlayerIds.includes(params.playerId)) {
        nextUnoSafe = [...nextUnoSafe, params.playerId];
      } else {
        nextVulnerable = params.playerId;
      }
    }

    const n = uno.playerOrder.length;
    let nextDirection: 1 | -1 = uno.direction;
    let nextPendingDraw = uno.pendingDraw;
    let nextTurnIndex = advanceTurnIndex(
      uno.currentTurnIndex,
      1,
      uno.direction,
      n
    );
    let actionText = `${playerName} لعب ${card.value}`;

    const colorAr = UNO_COLOR_LABELS[nextColor];
    const eventId = `ev_${now}_${Math.random().toString(36).slice(2, 6)}`;
    let skippedPlayerId: string | null = null;
    let reversed = false;
    let stackedDraw = false;

    if (uno.pendingDraw > 0) {
      // Strict Draw-Only Stacking: ONLY draw2 (+2) and draw4 (+4) stack on pendingDraw
      if (card.value === "draw4") {
        nextPendingDraw = uno.pendingDraw + 4;
        stackedDraw = true;
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `🔥 ${playerName} كدّس +4 (${colorAr})! السحب الآن +${nextPendingDraw}`;
      } else if (card.value === "draw2") {
        nextPendingDraw = uno.pendingDraw + 2;
        stackedDraw = true;
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `🔥 ${playerName} كدّس +2 (${colorAr})! السحب الآن +${nextPendingDraw}`;
      }
    } else {
      // Normal play (pendingDraw === 0)
      if (card.value === "draw4") {
        nextPendingDraw = 4;
        stackedDraw = true;
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `⚡ ${playerName} رمى +4 واختار ${colorAr}!`;
      } else if (card.value === "draw2") {
        nextPendingDraw = 2;
        stackedDraw = true;
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `⚡ ${playerName} رمى +2 (${colorAr})!`;
      } else if (card.value === "wild") {
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `🎨 ${playerName} غيّر اللون إلى ${colorAr}!`;
      } else if (card.value === "skip") {
        // Skips the next player immediately
        const skippedIdx = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        skippedPlayerId = uno.playerOrder[skippedIdx] ?? null;
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          2,
          nextDirection,
          n
        );
        actionText = `⛔ ${playerName} تخطّى اللاعب التالي (${colorAr})!`;
      } else if (card.value === "reverse") {
        // Reverses direction immediately and returns turn to the previous player
        reversed = true;
        nextDirection = uno.direction === 1 ? -1 : 1;
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `🔄 ${playerName} عكس الاتجاه وعاد الدور للسابق!`;
      } else {
        nextTurnIndex = advanceTurnIndex(
          uno.currentTurnIndex,
          1,
          nextDirection,
          n
        );
        actionText = `🃏 ${playerName} لعب ${card.value} (${colorAr})`;
      }
    }

    const colorChanged =
      isWildCard(card) || nextColor !== uno.activeColor;

    tx.update(stateRef, {
      uno: {
        ...uno,
        currentTurnIndex: nextTurnIndex,
        direction: nextDirection,
        activeColor: nextColor,
        discardTop: card,
        drawPileCount: deckDoc.drawPile.length,
        handCounts: nextHandCounts,
        pendingDraw: nextPendingDraw,
        drawnPlayableCardId: null,
        unoVulnerablePlayerId: nextVulnerable,
        unoSafePlayerIds: nextUnoSafe,
        lastActionText: actionText,
        lastEvent: {
          id: eventId,
          type: "play",
          actorId: params.playerId,
          card,
          skippedPlayerId,
          reversed,
          colorChanged,
          stackedDraw,
        },
      } satisfies UnoState,
      updatedAt: now,
    });
  });
}

export async function drawUnoCards(params: {
  roomCode: string;
  playerId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);
  const deckRef = getUnoDeckRef(params.roomCode);
  const handRef = getUnoHandRef(params.roomCode, params.playerId);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap, deckSnap, handSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
      tx.get(deckRef),
      tx.get(handRef),
    ]);
    if (
      !roomSnap.exists() ||
      !stateSnap.exists() ||
      !deckSnap.exists() ||
      !handSnap.exists()
    ) {
      return;
    }

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const uno = state.uno;
    const deckDoc = deckSnap.data() as UnoDeckDoc;
    const handDoc = handSnap.data() as UnoHandDoc;

    if (uno.phase !== "playing") return;
    if (uno.playerOrder[uno.currentTurnIndex] !== params.playerId) return;
    if (uno.drawnPlayableCardId) return;

    const now = Date.now();
    const playerName = room.players[params.playerId]?.name ?? "اللاعب";
    const drawCount = uno.pendingDraw > 0 ? uno.pendingDraw : 1;

    const { drawn, nextDrawPile, nextBuriedDiscard } = drawFromDeck(
      deckDoc.drawPile,
      deckDoc.buriedDiscard,
      drawCount
    );

    const nextCards = [...handDoc.cards, ...drawn];
    const nextHandCounts = {
      ...uno.handCounts,
      [params.playerId]: nextCards.length,
    };
    const nextUnoSafe = uno.unoSafePlayerIds.filter(
      (id) => id !== params.playerId
    );

    tx.set(handRef, {
      cards: nextCards,
      updatedAt: now,
    } satisfies UnoHandDoc);

    tx.set(deckRef, {
      drawPile: nextDrawPile,
      buriedDiscard: nextBuriedDiscard,
      updatedAt: now,
    } satisfies UnoDeckDoc);

    const n = uno.playerOrder.length;
    const drawEvent = {
      id: `ev_${now}_${Math.random().toString(36).slice(2, 6)}`,
      type: "draw" as const,
      actorId: params.playerId,
      drawCount,
    };

    if (uno.pendingDraw > 0) {
      // Drew all accumulated penalty cards and passed turn
      const nextTurnIndex = advanceTurnIndex(
        uno.currentTurnIndex,
        1,
        uno.direction,
        n
      );
      tx.update(stateRef, {
        uno: {
          ...uno,
          currentTurnIndex: nextTurnIndex,
          drawPileCount: nextDrawPile.length,
          handCounts: nextHandCounts,
          pendingDraw: 0,
          drawnPlayableCardId: null,
          unoVulnerablePlayerId: null,
          unoSafePlayerIds: nextUnoSafe,
          lastActionText: `💥 ${playerName} سحب ${drawCount} أوراق وانتهى العقاب!`,
          lastEvent: drawEvent,
        } satisfies UnoState,
        updatedAt: now,
      });
      return;
    }

    // Normal 1-card draw: check if drawn card is immediately playable
    const drawnCard = drawn[0];
    const isDrawnPlayable =
      Boolean(drawnCard) &&
      canPlayUnoCard({
        card: drawnCard,
        discardTop: uno.discardTop,
        activeColor: uno.activeColor,
        pendingDraw: 0,
        drawnPlayableCardId: null,
      });

    if (isDrawnPlayable && drawnCard) {
      tx.update(stateRef, {
        uno: {
          ...uno,
          drawPileCount: nextDrawPile.length,
          handCounts: nextHandCounts,
          drawnPlayableCardId: drawnCard.id,
          unoVulnerablePlayerId: null,
          unoSafePlayerIds: nextUnoSafe,
          lastActionText: `🃏 ${playerName} سحب ورقة صالحة — يقدر يلعبها أو يمرر!`,
          lastEvent: drawEvent,
        } satisfies UnoState,
        updatedAt: now,
      });
      return;
    }

    const nextTurnIndex = advanceTurnIndex(
      uno.currentTurnIndex,
      1,
      uno.direction,
      n
    );
    tx.update(stateRef, {
      uno: {
        ...uno,
        currentTurnIndex: nextTurnIndex,
        drawPileCount: nextDrawPile.length,
        handCounts: nextHandCounts,
        drawnPlayableCardId: null,
        unoVulnerablePlayerId: null,
        unoSafePlayerIds: nextUnoSafe,
        lastActionText: `🃏 ${playerName} سحب ورقة ومرّر الدور`,
        lastEvent: drawEvent,
      } satisfies UnoState,
      updatedAt: now,
    });
  });
}

export async function passUnoTurnAfterDraw(params: {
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
    const uno = state.uno;
    if (uno.phase !== "playing") return;
    if (uno.playerOrder[uno.currentTurnIndex] !== params.playerId) return;
    if (!uno.drawnPlayableCardId) return;

    const playerName = room.players[params.playerId]?.name ?? "اللاعب";
    const nextTurnIndex = advanceTurnIndex(
      uno.currentTurnIndex,
      1,
      uno.direction,
      uno.playerOrder.length
    );

    tx.update(stateRef, {
      "uno.currentTurnIndex": nextTurnIndex,
      "uno.drawnPlayableCardId": null,
      "uno.lastActionText": `⏭️ ${playerName} مرّر الدور`,
      updatedAt: Date.now(),
    });
  });
}

export async function callUno(params: {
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
    const uno = state.uno;
    if (uno.phase !== "playing") return;

    const cardCount = uno.handCounts[params.playerId] ?? 99;
    if (cardCount > 2) return;

    const playerName = room.players[params.playerId]?.name ?? "اللاعب";
    const nextSafe = Array.from(
      new Set([...uno.unoSafePlayerIds, params.playerId])
    );

    tx.update(stateRef, {
      "uno.unoSafePlayerIds": nextSafe,
      "uno.unoVulnerablePlayerId":
        uno.unoVulnerablePlayerId === params.playerId
          ? null
          : uno.unoVulnerablePlayerId,
      "uno.lastActionText": `🔥 ${playerName} صرخ UNO!`,
      updatedAt: Date.now(),
    });
  });
}

export async function catchUnoForgotten(params: {
  roomCode: string;
  catcherId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);
  const deckRef = getUnoDeckRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap, deckSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
      tx.get(deckRef),
    ]);
    if (!roomSnap.exists() || !stateSnap.exists() || !deckSnap.exists()) {
      return;
    }

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const uno = state.uno;
    const victimId = uno.unoVulnerablePlayerId;
    if (uno.phase !== "playing" || !victimId || victimId === params.catcherId) {
      return;
    }

    const victimHandRef = getUnoHandRef(params.roomCode, victimId);
    const victimHandSnap = await tx.get(victimHandRef);
    if (!victimHandSnap.exists()) return;

    const deckDoc = deckSnap.data() as UnoDeckDoc;
    const victimHand = victimHandSnap.data() as UnoHandDoc;
    const now = Date.now();

    const { drawn, nextDrawPile, nextBuriedDiscard } = drawFromDeck(
      deckDoc.drawPile,
      deckDoc.buriedDiscard,
      2
    );
    const nextCards = [...victimHand.cards, ...drawn];

    const catcherName = room.players[params.catcherId]?.name ?? "اللاعب";
    const victimName = room.players[victimId]?.name ?? "اللاعب";

    tx.set(victimHandRef, {
      cards: nextCards,
      updatedAt: now,
    } satisfies UnoHandDoc);

    tx.set(deckRef, {
      drawPile: nextDrawPile,
      buriedDiscard: nextBuriedDiscard,
      updatedAt: now,
    } satisfies UnoDeckDoc);

    tx.update(stateRef, {
      "uno.drawPileCount": nextDrawPile.length,
      "uno.handCounts": {
        ...uno.handCounts,
        [victimId]: nextCards.length,
      },
      "uno.unoVulnerablePlayerId": null,
      "uno.unoSafePlayerIds": uno.unoSafePlayerIds.filter(
        (id) => id !== victimId
      ),
      "uno.lastActionText": `🚨 ${catcherName} اعترض على ${victimName} (نسي UNO! +2 أوراق)`,
      "uno.lastEvent": {
        id: `ev_${now}_${Math.random().toString(36).slice(2, 6)}`,
        type: "catch_uno",
        actorId: victimId,
        drawCount: 2,
      },
      updatedAt: now,
    });
  });
}

// =========================================================================
// UNO Smart Bot Management (Host-only add/remove & private hand reader)
// =========================================================================

const BOT_NAMES = ["بوت 1", "بوت 2", "بوت 3"] as const;

export async function addUnoBot(params: {
  roomCode: string;
  hostId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as RoomMeta;
    if (room.hostId !== params.hostId) {
      throw new Error("فقط المضيف يمكنه إضافة بوت.");
    }
    if (room.activeGame !== "uno" && room.activeGame !== "jackaroo") return;

    const currentPlayers = Object.values(room.players);
    if (currentPlayers.length >= MAX_PLAYERS) {
      throw new Error(`الغرفة ممتلئة (${MAX_PLAYERS}/${MAX_PLAYERS}).`);
    }

    const existingNames = new Set(currentPlayers.map((p) => p.name));
    const botName =
      BOT_NAMES.find((name) => !existingNames.has(name)) ??
      `بوت ${currentPlayers.filter((p) => p.isBot).length + 1}`;

    const now = Date.now();
    const botId = `bot_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

    const botPlayer: Player = {
      id: botId,
      name: botName,
      isHost: false,
      isBot: true,
      score: 0,
      joinedAt: now,
      avatarColor: pickAvatarColor(room.players),
    };

    tx.update(roomRef, {
      players: {
        ...room.players,
        [botId]: botPlayer,
      },
      updatedAt: now,
    });
  });
}

export async function removeUnoBot(params: {
  roomCode: string;
  hostId: string;
  botId?: string;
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

    const bots = Object.values(room.players)
      .filter((p) => p.isBot)
      .sort((a, b) => b.joinedAt - a.joinedAt);

    const targetBot = params.botId
      ? room.players[params.botId]
      : bots[0];
    if (!targetBot || !targetBot.isBot) return;

    const remainingPlayers = { ...room.players };
    delete remainingPlayers[targetBot.id];

    const now = Date.now();
    tx.update(roomRef, {
      players: remainingPlayers,
      updatedAt: now,
    });

    if (stateSnap.exists()) {
      const state = stateSnap.data() as RoomGameState;
      if (state.uno?.phase === "playing" && state.uno.playerOrder.includes(targetBot.id)) {
        const nextOrder = state.uno.playerOrder.filter((id) => id !== targetBot.id);
        const nextTurnIndex =
          nextOrder.length > 0 ? state.uno.currentTurnIndex % nextOrder.length : 0;
        const nextHandCounts = { ...state.uno.handCounts };
        delete nextHandCounts[targetBot.id];
        tx.update(stateRef, {
          "uno.playerOrder": nextOrder,
          "uno.currentTurnIndex": nextTurnIndex,
          "uno.handCounts": nextHandCounts,
          "uno.drawnPlayableCardId": null,
          "uno.unoVulnerablePlayerId":
            state.uno.unoVulnerablePlayerId === targetBot.id
              ? null
              : state.uno.unoVulnerablePlayerId,
          updatedAt: now,
        });
      }
    }
  });
}

/**
 * One-shot read of a bot's private hand (`rooms/{code}/unoHands/{botId}`),
 * used exclusively by the Host's bot turn controller.
 */
export async function getUnoHandOnce(
  roomCode: string,
  playerId: string
): Promise<UnoCard[]> {
  const snap = await getDoc(getUnoHandRef(roomCode, playerId));
  if (!snap.exists()) return [];
  const data = snap.data() as Partial<UnoHandDoc>;
  return Array.isArray(data.cards) ? data.cards : [];
}

// =========================================================================
// Game 5: جاكارو - Jackaroo (Private hands in rooms/{code}/jackarooHands/{pid})
// =========================================================================

export async function getJackarooHandOnce(
  roomCode: string,
  playerId: string
): Promise<JackarooCard[]> {
  const snap = await getDoc(getJackarooHandRef(roomCode, playerId));
  if (!snap.exists()) return [];
  const data = snap.data() as Partial<JackarooHandDoc>;
  return Array.isArray(data.cards) ? data.cards : [];
}

export async function startNextJackarooRound(params: {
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

    const now = Date.now();
    const seatOrder =
      state.jackaroo.seatOrder.length === 4 &&
      state.jackaroo.seatOrder.every((id) => Boolean(room.players[id]))
        ? state.jackaroo.seatOrder
        : Object.values(room.players)
            .sort((a, b) => a.joinedAt - b.joinedAt)
            .slice(0, 4)
            .map((p) => p.id);

    const mode: JackarooMode = room.settings.jackarooMode ?? "teams";
    const includeJokers = room.settings.jackarooIncludeJokers ?? true;
    const deck = createShuffledJackarooDeck(includeJokers);
    const handCounts: Record<string, number> = {};

    for (const pid of seatOrder) {
      const hand = deck.splice(0, 4);
      handCounts[pid] = hand.length;
      tx.set(getJackarooHandRef(params.roomCode, pid), {
        cards: hand,
        updatedAt: now,
      } satisfies JackarooHandDoc);
    }

    tx.set(getJackarooDeckRef(params.roomCode), {
      drawPile: deck,
      buriedDiscard: [],
      updatedAt: now,
    } satisfies JackarooDeckDoc);

    const nextRoundNum = (state.jackaroo.roundNumber ?? 0) + 1;
    tx.update(stateRef, {
      jackaroo: {
        phase: "exchange",
        roundNumber: nextRoundNum,
        rules: {
          mode,
          includeJokers,
          allowSwapProtected: true,
          fourDirection: "backward_only",
        },
        seatOrder,
        currentTurnSeat: nextRoundNum % Math.max(1, seatOrder.length),
        marbles: createInitialMarbles(),
        discardTop: null,
        drawPileCount: deck.length,
        handCounts,
        exchangePicks: {},
        lastActionText: `🎲 بدأت الجولة ${nextRoundNum} — اختر ورقة للتبديل!`,
        lastEvent: {
          id: `ev_${now}_deal`,
          type: "deal",
          dealCount: 4,
        },
        winnerLabel: null,
        winnerPlayerIds: [],
      } satisfies JackarooState,
      updatedAt: now,
    });
  });
}

export async function submitJackarooExchange(params: {
  roomCode: string;
  playerId: string;
  cardId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const stateRef = getGameStateRef(params.roomCode);

  await runTransaction(db, async (tx) => {
    const stateSnap = await tx.get(stateRef);
    if (!stateSnap.exists()) return;

    const state = stateSnap.data() as RoomGameState;
    const jk = state.jackaroo;
    if (jk.phase !== "exchange") return;
    if (!jk.seatOrder.includes(params.playerId)) return;

    const nextPicks = {
      ...jk.exchangePicks,
      [params.playerId]: params.cardId,
    };

    const allPicked = jk.seatOrder.every((pid) => Boolean(nextPicks[pid]));
    const now = Date.now();

    if (!allPicked) {
      tx.update(stateRef, {
        "jackaroo.exchangePicks": nextPicks,
        updatedAt: now,
      });
      return;
    }

    // Read all 4 hands before writing (Firestore read-before-write rule)
    const handSnaps = await Promise.all(
      jk.seatOrder.map((pid) => tx.get(getJackarooHandRef(params.roomCode, pid)))
    );
    const handsBySeat: JackarooCard[][] = handSnaps.map((s) =>
      s.exists() ? ((s.data() as JackarooHandDoc).cards ?? []) : []
    );

    const extractedCards: (JackarooCard | null)[] = jk.seatOrder.map(
      (pid, seatIdx) => {
        const chosenId = nextPicks[pid];
        const hand = handsBySeat[seatIdx];
        const card = hand.find((c) => c.id === chosenId) ?? hand[0] ?? null;
        if (card) {
          handsBySeat[seatIdx] = hand.filter((c) => c.id !== card.id);
        }
        return card;
      }
    );

    // Deliver exchanged card: teams -> partner (seat+2)%4; solo -> clockwise next (seat+1)%4
    const n = jk.seatOrder.length;
    for (let seatIdx = 0; seatIdx < n; seatIdx++) {
      const card = extractedCards[seatIdx];
      if (!card) continue;
      const receiverIdx =
        jk.rules.mode === "teams" && n === 4
          ? getPartnerSeat(seatIdx)
          : (seatIdx + 1) % n;
      handsBySeat[receiverIdx] = [...handsBySeat[receiverIdx], card];
    }

    for (let seatIdx = 0; seatIdx < n; seatIdx++) {
      const pid = jk.seatOrder[seatIdx];
      tx.set(getJackarooHandRef(params.roomCode, pid), {
        cards: handsBySeat[seatIdx],
        updatedAt: now,
      } satisfies JackarooHandDoc);
    }

    tx.update(stateRef, {
      "jackaroo.phase": "playing",
      "jackaroo.exchangePicks": {},
      "jackaroo.lastActionText": "✅ تم تبديل الأوراق — بدأ اللعب!",
      "jackaroo.lastEvent": {
        id: `ev_${now}_exch`,
        type: "exchange",
      },
      updatedAt: now,
    });
  });
}

export async function playJackarooMove(params: {
  roomCode: string;
  playerId: string;
  cardId: string;
  move: JackarooMove;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);
  const deckRef = getJackarooDeckRef(params.roomCode);
  const handRef = getJackarooHandRef(params.roomCode, params.playerId);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap, deckSnap, handSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
      tx.get(deckRef),
      tx.get(handRef),
    ]);
    if (
      !roomSnap.exists() ||
      !stateSnap.exists() ||
      !deckSnap.exists() ||
      !handSnap.exists()
    ) {
      return;
    }

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const jk = state.jackaroo;
    const deckDoc = deckSnap.data() as JackarooDeckDoc;
    const handDoc = handSnap.data() as JackarooHandDoc;

    if (jk.phase !== "playing") return;
    const seatIdx = jk.currentTurnSeat;
    if (jk.seatOrder[seatIdx] !== params.playerId) return;

    const card = handDoc.cards.find((c) => c.id === params.cardId);
    if (!card) return;

    const applied = applyJackarooMove({
      marbles: jk.marbles,
      move: params.move,
      seat: seatIdx,
      mode: jk.rules.mode,
    });
    if (!applied) return;

    const now = Date.now();
    const playerName = room.players[params.playerId]?.name ?? "اللاعب";
    const remainingCards = handDoc.cards.filter((c) => c.id !== card.id);
    const nextHandCounts = {
      ...jk.handCounts,
      [params.playerId]: remainingCards.length,
    };

    const nextBuried = jk.discardTop
      ? [...deckDoc.buriedDiscard, jk.discardTop]
      : [...deckDoc.buriedDiscard];

    tx.set(handRef, {
      cards: remainingCards,
      updatedAt: now,
    } satisfies JackarooHandDoc);

    // Check victory
    if (applied.winnerSeats.length > 0) {
      const winnerPlayerIds = applied.winnerSeats
        .map((s) => jk.seatOrder[s])
        .filter(Boolean);
      const updatedPlayers = { ...room.players };
      for (const wid of winnerPlayerIds) {
        if (updatedPlayers[wid]) {
          updatedPlayers[wid] = {
            ...updatedPlayers[wid],
            score: updatedPlayers[wid].score + 1,
          };
        }
      }
      const winnerNames = winnerPlayerIds
        .map((id) => room.players[id]?.name ?? "اللاعب")
        .join(" و ");
      const winnerLabel =
        jk.rules.mode === "teams" ? `فريق ${winnerNames}` : winnerNames;

      tx.update(roomRef, {
        players: updatedPlayers,
        updatedAt: now,
      });
      tx.set(deckRef, {
        drawPile: deckDoc.drawPile,
        buriedDiscard: nextBuried,
        updatedAt: now,
      } satisfies JackarooDeckDoc);
      tx.update(stateRef, {
        jackaroo: {
          ...jk,
          phase: "round_result",
          marbles: applied.marbles,
          discardTop: card,
          handCounts: nextHandCounts,
          lastActionText: `🏆 فاز ${winnerLabel} بالجولة!`,
          lastEvent: {
            id: `ev_${now}_${Math.random().toString(36).slice(2, 6)}`,
            type: "play",
            actorId: params.playerId,
            card,
            eatenMarbleId: applied.eatenMarbleId,
            swappedMarbleIds: applied.swappedMarbleIds,
          },
          winnerLabel,
          winnerPlayerIds,
        } satisfies JackarooState,
        updatedAt: now,
      });
      return;
    }

    // Build action text
    let actionText = `🃏 ${playerName} لعب ${card.rank}`;
    if (params.move.type === "spawn") {
      actionText = `🚀 ${playerName} أخرج خرزة من البيت بـ ${card.rank}!`;
    } else if (params.move.type === "backward4") {
      actionText = `⬅️ ${playerName} رجع 4 خطوات للخلف!`;
    } else if (params.move.type === "swap") {
      actionText = `🔀 ${playerName} بدّل خرزته بـ ${card.rank}!`;
    } else if (params.move.type === "split7") {
      actionText = `✂️ ${playerName} قسّم الـ 7 (${params.move.stepsA} + ${params.move.stepsB})!`;
    }
    if (applied.eatenMarbleId) {
      actionText += " 💥 وأكل خرزة خصم!";
    }

    // Check if ALL players have emptied their 4-card hand -> deal fresh 4 cards + exchange phase!
    const allHandsEmpty = jk.seatOrder.every(
      (pid) => (nextHandCounts[pid] ?? 0) === 0
    );

    if (allHandsEmpty) {
      let drawPile = deckDoc.drawPile;
      let buried = [...nextBuried, card];
      const freshCounts: Record<string, number> = {};

      for (const pid of jk.seatOrder) {
        const dealt = drawJackarooCards(
          drawPile,
          buried,
          4,
          jk.rules.includeJokers
        );
        drawPile = dealt.nextDrawPile;
        buried = dealt.nextBuriedDiscard;
        freshCounts[pid] = dealt.drawn.length;
        tx.set(getJackarooHandRef(params.roomCode, pid), {
          cards: dealt.drawn,
          updatedAt: now,
        } satisfies JackarooHandDoc);
      }

      tx.set(deckRef, {
        drawPile,
        buriedDiscard: buried,
        updatedAt: now,
      } satisfies JackarooDeckDoc);

      tx.update(stateRef, {
        jackaroo: {
          ...jk,
          phase: "exchange",
          currentTurnSeat: (seatIdx + 1) % jk.seatOrder.length,
          marbles: applied.marbles,
          discardTop: card,
          drawPileCount: drawPile.length,
          handCounts: freshCounts,
          exchangePicks: {},
          lastActionText: `${actionText} • توزيع 4 أوراق جديدة للتبديل!`,
          lastEvent: {
            id: `ev_${now}_redeal`,
            type: "deal",
            actorId: params.playerId,
            card,
            eatenMarbleId: applied.eatenMarbleId,
            swappedMarbleIds: applied.swappedMarbleIds,
            dealCount: 4,
          },
        } satisfies JackarooState,
        updatedAt: now,
      });
      return;
    }

    tx.set(deckRef, {
      drawPile: deckDoc.drawPile,
      buriedDiscard: nextBuried,
      updatedAt: now,
    } satisfies JackarooDeckDoc);

    tx.update(stateRef, {
      jackaroo: {
        ...jk,
        currentTurnSeat: (seatIdx + 1) % jk.seatOrder.length,
        marbles: applied.marbles,
        discardTop: card,
        drawPileCount: deckDoc.drawPile.length,
        handCounts: nextHandCounts,
        lastActionText: actionText,
        lastEvent: {
          id: `ev_${now}_${Math.random().toString(36).slice(2, 6)}`,
          type: "play",
          actorId: params.playerId,
          card,
          eatenMarbleId: applied.eatenMarbleId,
          swappedMarbleIds: applied.swappedMarbleIds,
        },
      } satisfies JackarooState,
      updatedAt: now,
    });
  });
}

export async function burnJackarooCard(params: {
  roomCode: string;
  playerId: string;
  cardId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const roomRef = getRoomRef(params.roomCode);
  const stateRef = getGameStateRef(params.roomCode);
  const deckRef = getJackarooDeckRef(params.roomCode);
  const handRef = getJackarooHandRef(params.roomCode, params.playerId);

  await runTransaction(db, async (tx) => {
    const [roomSnap, stateSnap, deckSnap, handSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(stateRef),
      tx.get(deckRef),
      tx.get(handRef),
    ]);
    if (
      !roomSnap.exists() ||
      !stateSnap.exists() ||
      !deckSnap.exists() ||
      !handSnap.exists()
    ) {
      return;
    }

    const room = roomSnap.data() as RoomMeta;
    const state = stateSnap.data() as RoomGameState;
    const jk = state.jackaroo;
    const deckDoc = deckSnap.data() as JackarooDeckDoc;
    const handDoc = handSnap.data() as JackarooHandDoc;

    if (jk.phase !== "playing") return;
    const seatIdx = jk.currentTurnSeat;
    if (jk.seatOrder[seatIdx] !== params.playerId) return;

    const card = handDoc.cards.find((c) => c.id === params.cardId);
    if (!card) return;

    const now = Date.now();
    const playerName = room.players[params.playerId]?.name ?? "اللاعب";
    const remainingCards = handDoc.cards.filter((c) => c.id !== card.id);
    const nextHandCounts = {
      ...jk.handCounts,
      [params.playerId]: remainingCards.length,
    };

    const nextBuried = jk.discardTop
      ? [...deckDoc.buriedDiscard, jk.discardTop]
      : [...deckDoc.buriedDiscard];

    tx.set(handRef, {
      cards: remainingCards,
      updatedAt: now,
    } satisfies JackarooHandDoc);

    const allHandsEmpty = jk.seatOrder.every(
      (pid) => (nextHandCounts[pid] ?? 0) === 0
    );

    if (allHandsEmpty) {
      let drawPile = deckDoc.drawPile;
      let buried = [...nextBuried, card];
      const freshCounts: Record<string, number> = {};

      for (const pid of jk.seatOrder) {
        const dealt = drawJackarooCards(
          drawPile,
          buried,
          4,
          jk.rules.includeJokers
        );
        drawPile = dealt.nextDrawPile;
        buried = dealt.nextBuriedDiscard;
        freshCounts[pid] = dealt.drawn.length;
        tx.set(getJackarooHandRef(params.roomCode, pid), {
          cards: dealt.drawn,
          updatedAt: now,
        } satisfies JackarooHandDoc);
      }

      tx.set(deckRef, {
        drawPile,
        buriedDiscard: buried,
        updatedAt: now,
      } satisfies JackarooDeckDoc);

      tx.update(stateRef, {
        jackaroo: {
          ...jk,
          phase: "exchange",
          currentTurnSeat: (seatIdx + 1) % jk.seatOrder.length,
          discardTop: card,
          drawPileCount: drawPile.length,
          handCounts: freshCounts,
          exchangePicks: {},
          lastActionText: `⏭️ ${playerName} حرق ${card.rank} • توزيع 4 أوراق جديدة للتبديل!`,
          lastEvent: {
            id: `ev_${now}_redeal`,
            type: "deal",
            actorId: params.playerId,
            card,
            dealCount: 4,
          },
        } satisfies JackarooState,
        updatedAt: now,
      });
      return;
    }

    tx.set(deckRef, {
      drawPile: deckDoc.drawPile,
      buriedDiscard: nextBuried,
      updatedAt: now,
    } satisfies JackarooDeckDoc);

    tx.update(stateRef, {
      jackaroo: {
        ...jk,
        currentTurnSeat: (seatIdx + 1) % jk.seatOrder.length,
        discardTop: card,
        drawPileCount: deckDoc.drawPile.length,
        handCounts: nextHandCounts,
        lastActionText: `⏭️ ${playerName} حرق ورقة ${card.rank} وتجاوز الدور`,
        lastEvent: {
          id: `ev_${now}_${Math.random().toString(36).slice(2, 6)}`,
          type: "burn",
          actorId: params.playerId,
          card,
        },
      } satisfies JackarooState,
      updatedAt: now,
    });
  });
}
