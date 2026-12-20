"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Copy,
  Gamepad2,
  Hand,
  Home,
  Loader2,
  LogOut,
  Mic,
  MicOff,
  RefreshCw,
  SkipForward,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { GAME_NAME, MAX_PLAYERS } from "@/lib/constants";
import { isFirebaseConfigured } from "@/lib/firebase";
import { getGameMeta } from "@/lib/games";
import {
  getOrCreatePlayerId,
  getSavedPlayerName,
  savePlayerName,
} from "@/lib/playerIdentity";
import { PROMPT_CATEGORY_LABELS } from "@/lib/prompts";
import {
  activateRound,
  addUnoBot,
  advanceBaraPhase,
  burnJackarooCard,
  callUno,
  castBaraVote,
  castMeenAktharVote,
  castVote,
  catchUnoForgotten,
  claimRound,
  createInitialGameState,
  drawUnoCards,
  joinRoom,
  kickPlayer,
  leaveRoom,
  markBaraRoleReady,
  nextBaraRound,
  nextMeenAktharRound,
  normalizeRoomCode,
  passUnoTurnAfterDraw,
  playJackarooMove,
  playUnoCard,
  removeUnoBot,
  requestVarReview,
  returnToLobby,
  revealMeenAktharEarly,
  skipRound,
  startGame,
  startNextJackarooRound,
  startNextRound,
  startNextUnoRound,
  submitBaraOutsiderGuess,
  submitJackarooExchange,
  subscribeToGameState,
  subscribeToJackarooHand,
  subscribeToRoomMeta,
  subscribeToUnoHand,
  switchActiveGame,
  updateRoomSettings,
} from "@/lib/roomService";
import { captureVideoSnapshot } from "@/lib/snapshot";
import { soundFX } from "@/lib/sound";
import { useJackarooBotController } from "@/hooks/useJackarooBotController";
import { useLocalMedia } from "@/hooks/useLocalMedia";
import { useUnoBotController } from "@/hooks/useUnoBotController";
import { useWebRTCMesh } from "@/hooks/useWebRTCMesh";
import { BrandLogo } from "@/components/BrandLogo";
import { FirebaseConfigWarning } from "@/components/FirebaseConfigWarning";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import {
  BaraBanner,
  BaraBottom,
  BaraOverlay,
} from "@/components/room/BaraControls";
import { CameraGrid } from "@/components/room/CameraGrid";
import { CountdownOverlay } from "@/components/room/CountdownOverlay";
import { GameSwitcherModal } from "@/components/room/GameSwitcherModal";
import { LeaderboardOverlay } from "@/components/room/LeaderboardOverlay";
import { LobbyControls } from "@/components/room/LobbyControls";
import {
  MeenAktharBanner,
  MeenAktharBottom,
} from "@/components/room/MeenAktharControls";
import { ReviewModal } from "@/components/room/ReviewModal";
import {
  JackarooRoundResultOverlay,
  JackarooTabletop,
} from "@/components/room/JackarooTabletop";
import { UnoRoundResultOverlay } from "@/components/room/UnoControls";
import { UnoTabletop } from "@/components/room/UnoTabletop";
import type { JackarooMove } from "@/lib/jackarooEngine";
import type {
  GameId,
  JackarooCard,
  RoomGameState,
  RoomMeta,
  RoomSettings,
  UnoCard,
  UnoColor,
  VoteDecision,
} from "@/types/game";

const emptySubscribe = () => () => {};

interface GameRoomClientProps {
  rawCode: string;
}

export function GameRoomClient({ rawCode }: GameRoomClientProps) {
  const router = useRouter();
  const roomCode = normalizeRoomCode(rawCode);
  const firebaseReady = isFirebaseConfigured();

  const myId = useSyncExternalStore(
    emptySubscribe,
    getOrCreatePlayerId,
    () => ""
  );
  const savedName = useSyncExternalStore(
    emptySubscribe,
    getSavedPlayerName,
    () => ""
  );
  const [joinNameInput, setJoinNameInput] = useState<string | null>(null);
  const joinName = joinNameInput ?? savedName;

  // Split Firestore state: RoomMeta vs RoomGameState vs private UNO/Jackaroo hands
  const [room, setRoom] = useState<RoomMeta | null>(null);
  const [gameState, setGameState] = useState<RoomGameState>(() =>
    createInitialGameState("jibha")
  );
  const [myUnoHand, setMyUnoHand] = useState<UnoCard[]>([]);
  const [myJackarooHand, setMyJackarooHand] = useState<JackarooCard[]>([]);
  const [isLoadingRoom, setIsLoadingRoom] = useState(
    Boolean(firebaseReady && roomCode)
  );
  const [roomError, setRoomError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [isGameSwitcherOpen, setIsGameSwitcherOpen] = useState(false);
  const [flashState, setFlashState] = useState<{
    playerId: string | null;
    nonce: number;
  }>({ playerId: null, nonce: 0 });

  const localVideoElRef = useRef<HTMLVideoElement | null>(null);
  const prevJibhaPhaseRef = useRef<string | null>(null);
  const prevOtherPhaseRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const triggerShutterFlash = useCallback((playerId: string) => {
    setFlashState((prev) => ({
      playerId,
      nonce: prev.nonce + 1,
    }));
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // 1) Subscription to Room Meta (`rooms/{code}`) — ONLY updates on players/scores/host/activeGame
  useEffect(() => {
    if (!firebaseReady || !roomCode) return;

    const unsubscribe = subscribeToRoomMeta(
      roomCode,
      (data) => {
        setRoom(data);
        setRoomError(null);
        setIsLoadingRoom(false);
      },
      (err) => {
        setRoomError(err.message || "تعذر الاتصال بالغرفة.");
        setIsLoadingRoom(false);
      }
    );

    return () => unsubscribe();
  }, [firebaseReady, roomCode]);

  // 2) Separate Subscription to Game State (`rooms/{code}/state/current`)
  useEffect(() => {
    if (!firebaseReady || !roomCode) return;

    const unsubscribe = subscribeToGameState(
      roomCode,
      (state) => {
        // Jibha sound & shutter flash transitions
        const prevJibha = prevJibhaPhaseRef.current;
        const currJibha = state.jibha.phase;
        if (prevJibha && prevJibha !== currJibha) {
          if (currJibha === "reviewing") {
            soundFX.claimBuzz();
            if (state.jibha.claim?.playerId) {
              triggerShutterFlash(state.jibha.claim.playerId);
            }
          } else if (prevJibha === "reviewing" && currJibha === "active") {
            soundFX.rejected();
            if (state.jibha.lastRejectedNotice) {
              showToast(
                `❌ تم رفض لقطة ${state.jibha.lastRejectedNotice.playerName} — الجولة مستمرة!`
              );
            }
          } else if (currJibha === "round_result") {
            if (state.jibha.lastRoundOutcome?.reason === "accepted") {
              soundFX.accepted();
            } else {
              soundFX.rejected();
            }
          } else if (currJibha === "finished") {
            soundFX.victory();
          }
        }
        prevJibhaPhaseRef.current = currJibha;

        // Sound cues for Meen Akthar, Bara, UNO & Jackaroo transitions
        const otherPhaseKey = `${state.activeGame}:${state.meenAkthar.phase}:${state.bara.phase}:${state.uno.phase}:${state.jackaroo.phase}`;
        const prevOther = prevOtherPhaseRef.current;
        if (prevOther && prevOther !== otherPhaseKey) {
          if (
            state.meenAkthar.phase === "finished" ||
            state.bara.phase === "finished" ||
            state.uno.phase === "round_result" ||
            state.jackaroo.phase === "round_result"
          ) {
            soundFX.victory();
          } else if (
            state.meenAkthar.phase === "reveal" ||
            state.bara.phase === "round_result"
          ) {
            soundFX.accepted();
          }
        }
        prevOtherPhaseRef.current = otherPhaseKey;

        setGameState(state);
      },
      () => {
        // Ignore transient subdoc errors when room is deleted
      }
    );

    return () => unsubscribe();
  }, [firebaseReady, roomCode, showToast, triggerShutterFlash]);

  const isKicked = Boolean(
    room && myId && room.kickedPlayerIds?.includes(myId)
  );
  const isJoined = Boolean(room && myId && room.players[myId] && !isKicked);
  const isHost = Boolean(room && myId && room.hostId === myId);
  const activeGame: GameId = room?.activeGame ?? "jibha";

  // 3) Separate private subscription ONLY for my UNO hand (`rooms/{code}/unoHands/{myId}`)
  useEffect(() => {
    if (!firebaseReady || !roomCode || !myId || !isJoined || activeGame !== "uno") {
      return;
    }

    const unsubscribe = subscribeToUnoHand(
      roomCode,
      myId,
      (cards) => setMyUnoHand(cards),
      () => {
        // Ignore transient permission/deletion errors
      }
    );

    return () => unsubscribe();
  }, [firebaseReady, roomCode, myId, isJoined, activeGame]);

  // 4) Separate private subscription ONLY for my Jackaroo hand (`rooms/{code}/jackarooHands/{myId}`)
  useEffect(() => {
    if (
      !firebaseReady ||
      !roomCode ||
      !myId ||
      !isJoined ||
      activeGame !== "jackaroo"
    ) {
      return;
    }

    const unsubscribe = subscribeToJackarooHand(
      roomCode,
      myId,
      (cards) => setMyJackarooHand(cards),
      () => {
        // Ignore transient errors
      }
    );

    return () => unsubscribe();
  }, [firebaseReady, roomCode, myId, isJoined, activeGame]);

  const playersList = useMemo(
    () => (room ? Object.values(room.players) : []),
    [room]
  );

  const botCount = useMemo(
    () => playersList.filter((p) => p.isBot).length,
    [playersList]
  );

  // Exclude bots from WebRTC Mesh — bots never use cameras or peer connections
  const peerIds = useMemo(
    () =>
      playersList
        .filter((p) => p.id !== myId && !p.isBot)
        .map((p) => p.id),
    [playersList, myId]
  );

  // Isolated Host-only Smart AI Bot turn controllers (UNO + Jackaroo)
  useUnoBotController({
    roomCode,
    activeGame,
    unoState: gameState.uno,
    players: room?.players ?? {},
    isHost,
  });

  useJackarooBotController({
    roomCode,
    activeGame,
    jackarooState: gameState.jackaroo,
    players: room?.players ?? {},
    isHost,
  });

  // Local Camera & Microphone (always stays live across game switches & snapshots)
  const {
    localStream,
    isMicMuted,
    isCameraOff,
    facingMode,
    mediaError,
    isMediaReady,
    isSwitchingCamera,
    toggleMic,
    toggleCamera,
    switchCamera,
    retryMedia,
  } = useLocalMedia(isJoined);

  // WebRTC Mesh across up to 4 players
  const {
    remoteStreams,
    connectionStates,
    replaceVideoTrack,
    reconnectPeer,
    reconnectAllPeers,
  } = useWebRTCMesh({
    roomCode,
    myId,
    peerIds,
    localStream,
    enabled: isJoined && isMediaReady,
  });

  const handleLocalVideoRef = useCallback((el: HTMLVideoElement | null) => {
    localVideoElRef.current = el;
  }, []);

  const getInviteUrl = useCallback(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/room/${roomCode}`;
  }, [roomCode]);

  const handleCopyInvite = useCallback(async () => {
    const url = getInviteUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      showToast("تم نسخ رابط الدعوة!");
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      showToast(`رمز الغرفة: ${roomCode}`);
    }
  }, [getInviteUrl, roomCode, showToast]);

  const handleShareInvite = useCallback(async () => {
    const url = getInviteUrl();
    if (!url) return;
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title: GAME_NAME,
          text: `انضم معي في ${GAME_NAME}! رمز الغرفة: ${roomCode}`,
          url,
        });
        return;
      } catch {
        // User cancelled share or unsupported, fallback to copy
      }
    }
    await handleCopyInvite();
  }, [getInviteUrl, roomCode, handleCopyInvite]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const trimmed = joinName.trim();
    if (!trimmed) {
      setJoinError("يرجى كتابة اسمك للدخول.");
      return;
    }

    setIsJoining(true);
    try {
      const id = myId || getOrCreatePlayerId();
      savePlayerName(trimmed);
      await joinRoom({
        roomCode,
        playerId: id,
        playerName: trimmed,
      });
    } catch (err) {
      setJoinError(
        err instanceof Error ? err.message : "تعذر الانضمام إلى الغرفة."
      );
    } finally {
      setIsJoining(false);
    }
  };

  const handleSwitchCamera = async () => {
    const newTrack = await switchCamera();
    if (newTrack) {
      await replaceVideoTrack(newTrack);
    }
  };

  const handleRetryMedia = async () => {
    await retryMedia();
    reconnectAllPeers();
  };

  const handleToggleSfx = () => {
    const next = !isSfxMuted;
    setIsSfxMuted(next);
    soundFX.setMuted(next);
  };

  const handleLeaveRoom = async () => {
    if (myId && isJoined) {
      try {
        await leaveRoom({ roomCode, playerId: myId });
      } catch {
        // ignore errors on exit
      }
    }
    router.push("/");
  };

  const handleKickPlayer = useCallback(
    async (targetPlayerId: string) => {
      if (!isHost) return;
      try {
        if (targetPlayerId.startsWith("bot_")) {
          await removeUnoBot({
            roomCode,
            hostId: myId,
            botId: targetPlayerId,
          });
          showToast("تمت إزالة البوت من الغرفة.");
          return;
        }
        await kickPlayer({
          roomCode,
          hostId: myId,
          targetPlayerId,
        });
        showToast("تم طرد اللاعب من الغرفة.");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "تعذر طرد اللاعب.");
      }
    },
    [isHost, roomCode, myId, showToast]
  );

  const handleAddBot = async () => {
    if (!isHost) return;
    try {
      await addUnoBot({ roomCode, hostId: myId });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "تعذر إضافة البوت.");
    }
  };

  const handleRemoveBot = async () => {
    if (!isHost) return;
    await removeUnoBot({ roomCode, hostId: myId });
  };

  const handleUpdateSettings = async (nextSettings: RoomSettings) => {
    if (!isHost) return;
    await updateRoomSettings({ roomCode, settings: nextSettings });
  };

  const handleSwitchGame = async (nextGame: GameId) => {
    if (!isHost) return;
    await switchActiveGame({ roomCode, hostId: myId, nextGame });
    showToast(`تم التحويل إلى لعبة ${getGameMeta(nextGame).name}!`);
  };

  const handleStartGame = async () => {
    if (!isHost) return;
    await startGame({ roomCode, hostId: myId });
  };

  const handleCountdownFinish = useCallback(() => {
    if (!isHost) return;
    void activateRound({ roomCode, hostId: myId });
  }, [isHost, roomCode, myId]);

  const handleClaim = async () => {
    if (gameState.jibha.phase !== "active" || isClaiming) return;
    setIsClaiming(true);
    try {
      soundFX.shutterClick();
      triggerShutterFlash(myId);

      const snapshotDataUrl = captureVideoSnapshot(
        localVideoElRef.current,
        facingMode === "user"
      );
      const result = await claimRound({
        roomCode,
        playerId: myId,
        snapshotDataUrl,
      });
      if (!result.claimed && result.existingClaimant) {
        showToast(`سبقك ${result.existingClaimant} بلحظة!`);
      }
    } catch {
      showToast("تعذر إرسال الضغط، حاول مجدداً.");
    } finally {
      setIsClaiming(false);
    }
  };

  const handleVote = async (decision: VoteDecision, forceByHost = false) => {
    await castVote({
      roomCode,
      voterId: myId,
      decision,
      forceByHost,
    });
  };

  const handleRequestVar = async () => {
    if (!myId) return;
    try {
      await requestVarReview({ roomCode, playerId: myId });
    } catch {
      // Local VAR zoom still works even if notification fails
    }
  };

  const handleSkipRound = async () => {
    if (!isHost) return;
    await skipRound({ roomCode, hostId: myId });
  };

  const handleNextRound = async () => {
    if (!isHost) return;
    await startNextRound({ roomCode, hostId: myId });
  };

  const handleRematch = async () => {
    if (!isHost) return;
    await startGame({ roomCode, hostId: myId });
  };

  const handleReturnToLobby = async () => {
    if (!isHost) return;
    await returnToLobby({ roomCode, hostId: myId });
  };

  // Direct camera-tile tap vote handler for Meen Akthar & Bara
  const handleSelectTileVote = useCallback(
    (targetPlayerId: string) => {
      if (activeGame === "meen_akthar" && gameState.meenAkthar.phase === "voting") {
        void castMeenAktharVote({
          roomCode,
          voterId: myId,
          targetPlayerId,
        });
      } else if (activeGame === "bara" && gameState.bara.phase === "voting") {
        void castBaraVote({
          roomCode,
          voterId: myId,
          suspectPlayerId: targetPlayerId,
        });
      }
    },
    [activeGame, gameState.meenAkthar.phase, gameState.bara.phase, roomCode, myId]
  );

  // Memoize CameraGrid badges so VideoTiles don't re-render unnecessarily
  const voteBadges = useMemo(() => {
    if (
      activeGame === "meen_akthar" &&
      gameState.meenAkthar.phase === "reveal"
    ) {
      const map: Record<string, string> = {};
      for (const [pid, count] of Object.entries(
        gameState.meenAkthar.voteCounts
      )) {
        if (count > 0) {
          map[pid] = `${count} ${count === 1 ? "صوت" : "أصوات"}`;
        }
      }
      return map;
    }

    if (activeGame === "uno" && gameState.uno.phase === "playing") {
      const map: Record<string, string> = {};
      for (const [pid, count] of Object.entries(gameState.uno.handCounts)) {
        if (count === 1 && gameState.uno.unoSafePlayerIds.includes(pid)) {
          map[pid] = "🔥 UNO! (1)";
        } else {
          map[pid] = `🃏 ${count}`;
        }
      }
      return map;
    }

    return undefined;
  }, [
    activeGame,
    gameState.meenAkthar.phase,
    gameState.meenAkthar.voteCounts,
    gameState.uno.phase,
    gameState.uno.handCounts,
    gameState.uno.unoSafePlayerIds,
  ]);

  const stableCopyInvite = useCallback(() => {
    void handleCopyInvite();
  }, [handleCopyInvite]);

  // --- Non-joined / Edge States ---

  if (!firebaseReady) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4">
        <ThemeSwitcher variant="full" />
        <FirebaseConfigWarning />
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--bg-control)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
        >
          <Home className="h-4 w-4" />
          <span>العودة للرئيسية</span>
        </Link>
      </main>
    );
  }

  if (isLoadingRoom) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--accent-text)]" />
        <p className="text-sm font-bold text-[var(--text-secondary)]">
          جاري تحميل الغرفة {roomCode}...
        </p>
      </main>
    );
  }

  if (roomError || !room) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-500/15 text-rose-500">
          <AlertCircle className="h-9 w-9" />
        </div>
        <h1 className="text-2xl font-black text-[var(--text-primary)]">
          {roomError ? "خطأ في الاتصال" : "الغرفة غير موجودة"}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          {roomError ??
            `لم نتمكن من العثور على غرفة بالرمز (${roomCode}). ربما انتهت أو تم إغلاقها.`}
        </p>
        <Link
          href="/"
          className="bg-theme-gradient flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-black text-[var(--accent-fg)] transition"
        >
          <Home className="h-4 w-4" />
          <span>العودة للصفحة الرئيسية</span>
        </Link>
      </main>
    );
  }

  if (isKicked) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-500/15 text-rose-500">
          <AlertCircle className="h-9 w-9" />
        </div>
        <h1 className="text-2xl font-black text-[var(--text-primary)]">
          تم طردك من الغرفة
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          قام مضيف الغرفة بإزالتك من هذه الجلسة.
        </p>
        <Link
          href="/"
          className="bg-theme-gradient flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-black text-[var(--accent-fg)] transition"
        >
          <Home className="h-4 w-4" />
          <span>العودة للصفحة الرئيسية</span>
        </Link>
      </main>
    );
  }

  if (!isJoined) {
    const isFull = playersList.length >= MAX_PLAYERS;
    const activeMeta = getGameMeta(activeGame);
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-8">
        <ThemeSwitcher variant="full" />
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-6 shadow-2xl">
          <div className="mb-5 flex flex-col items-center text-center">
            <BrandLogo size="md" />
            <h1 className="mt-3 text-2xl font-black text-[var(--text-primary)]">
              انضمام إلى الغرفة{" "}
              <span dir="ltr" className="font-mono text-[var(--accent-text)]">
                {room.code}
              </span>
            </h1>
            <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
              {activeMeta.emoji} {activeMeta.name} • اللاعبون:{" "}
              {playersList.length} / {MAX_PLAYERS}
            </p>
          </div>

          {isFull ? (
            <div className="space-y-4 text-center">
              <p className="rounded-2xl border border-rose-500/35 bg-rose-500/12 p-4 text-sm font-bold text-rose-500">
                عذراً، هذه الغرفة ممتلئة حالياً ({MAX_PLAYERS}/{MAX_PLAYERS}).
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--bg-control)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
              >
                <Home className="h-4 w-4" />
                <span>أنشئ غرفتك الخاصة</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="invite-player-name"
                  className="block text-sm font-bold text-[var(--text-primary)]"
                >
                  اختر اسمك
                </label>
                <input
                  id="invite-player-name"
                  type="text"
                  maxLength={18}
                  autoFocus
                  value={joinName}
                  onChange={(e) => setJoinNameInput(e.target.value)}
                  placeholder="مثال: أحمد، نورة..."
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-3.5 text-base font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-mid)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
                />
              </div>

              {joinError && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs font-bold text-rose-500">
                  {joinError}
                </p>
              )}

              <button
                type="submit"
                disabled={isJoining}
                className="bg-theme-gradient w-full rounded-2xl py-3.5 text-base font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                {isJoining ? "جاري الدخول..." : "دخول وفتح الكاميرا"}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  // --- Main In-Room Unified Multi-Game Interface ---

  const activeGameMeta = getGameMeta(activeGame);

  const isInLobby =
    (activeGame === "jibha" && gameState.jibha.phase === "lobby") ||
    (activeGame === "meen_akthar" && gameState.meenAkthar.phase === "lobby") ||
    (activeGame === "bara" && gameState.bara.phase === "lobby") ||
    (activeGame === "uno" && gameState.uno.phase === "lobby") ||
    (activeGame === "jackaroo" && gameState.jackaroo.phase === "lobby");

  const isGameFinished =
    (activeGame === "jibha" && gameState.jibha.phase === "finished") ||
    (activeGame === "meen_akthar" &&
      gameState.meenAkthar.phase === "finished") ||
    (activeGame === "bara" && gameState.bara.phase === "finished");

  const currentRoundNumber =
    activeGame === "jibha"
      ? gameState.jibha.currentRound
      : activeGame === "meen_akthar"
      ? gameState.meenAkthar.currentRound
      : activeGame === "uno"
      ? gameState.uno.roundNumber
      : activeGame === "jackaroo"
      ? gameState.jackaroo.roundNumber
      : gameState.bara.currentRound;

  const isJibhaActive =
    activeGame === "jibha" && gameState.jibha.phase === "active";

  const isUnoPlaying =
    activeGame === "uno" && gameState.uno.phase === "playing";

  const isJackarooPlaying =
    activeGame === "jackaroo" &&
    (gameState.jackaroo.phase === "exchange" ||
      gameState.jackaroo.phase === "playing");

  const isTileVoteSelectable =
    (activeGame === "meen_akthar" && gameState.meenAkthar.phase === "voting") ||
    (activeGame === "bara" && gameState.bara.phase === "voting");

  const myVotedTargetId =
    activeGame === "meen_akthar"
      ? gameState.meenAkthar.votes[myId] ?? null
      : activeGame === "bara"
      ? gameState.bara.votes[myId] ?? null
      : isUnoPlaying
      ? gameState.uno.playerOrder[gameState.uno.currentTurnIndex] ?? null
      : null;

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:gap-2.5 sm:px-4">
      {/* Top Bar (shrink-0, zero backdrop-blur for smooth iPadOS Safari FPS) */}
      <header className="flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-2.5 py-1.5 sm:px-3 sm:py-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={stableCopyInvite}
            className="flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-1 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent-border)]"
          >
            <span
              dir="ltr"
              className="font-mono tracking-wider text-[var(--accent-text)]"
            >
              {room.code}
            </span>
            {copiedInvite ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            )}
          </button>

          {!isInLobby && (
            <span className="hidden rounded-xl bg-[var(--accent-soft-bg)] px-2.5 py-1 text-xs font-extrabold text-[var(--accent-text)] sm:inline-block">
              {activeGame === "uno" || activeGame === "jackaroo"
                ? `${activeGameMeta.emoji} جولة ${currentRoundNumber}`
                : `${activeGameMeta.emoji} ${currentRoundNumber}/${room.settings.totalRounds}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {isHost && (
            <button
              type="button"
              onClick={() => setIsGameSwitcherOpen(true)}
              title="تغيير اللعبة"
              className="flex items-center gap-1 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] px-2 py-2 text-xs font-extrabold text-[var(--accent-text)] transition hover:opacity-90 sm:px-2.5"
            >
              <Gamepad2 className="h-4 w-4" />
              <span className="hidden md:inline">تغيير اللعبة</span>
            </button>
          )}
          <ThemeSwitcher variant="compact" />
          <button
            type="button"
            onClick={handleToggleSfx}
            title={
              isSfxMuted ? "تشغيل المؤثرات الصوتية" : "كتم المؤثرات الصوتية"
            }
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-control)] p-2 text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)]"
          >
            {isSfxMuted ? (
              <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[var(--accent-text)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleLeaveRoom()}
            className="flex items-center gap-1 rounded-xl bg-rose-500/15 px-2 py-2 text-xs font-bold text-rose-500 transition hover:bg-rose-500 hover:text-white sm:px-2.5"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </header>

      {/* Media Error Banner */}
      {mediaError && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-500">
          <span>{mediaError}</span>
          <button
            type="button"
            onClick={() => void handleRetryMedia()}
            className="flex items-center gap-1 rounded-xl bg-rose-500 px-3 py-1.5 font-bold text-white hover:bg-rose-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed left-1/2 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] z-50 -translate-x-1/2 rounded-full border border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-4 py-2 text-xs font-extrabold text-[var(--accent-text)] shadow-xl sm:text-sm">
          {toastMessage}
        </div>
      )}

      {/* Game-Specific Top Prompt Banner (Pinned with shrink-0) */}
      {isJibhaActive && gameState.jibha.currentPrompt && (
        <section className="animate-pop-in relative shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-3 py-2 text-center sm:px-4 sm:py-2.5 lg:py-3">
          <div className="pointer-events-none absolute inset-0 bg-[var(--accent-soft-bg)]" />
          <div className="relative">
            <div className="mb-0.5 flex items-center justify-center gap-2 sm:mb-1">
              <span className="bg-theme-gradient rounded-full px-2.5 py-0.5 text-[11px] font-black text-[var(--accent-fg)]">
                {PROMPT_CATEGORY_LABELS[gameState.jibha.currentPrompt.category]}
              </span>
              {isHost && (
                <button
                  type="button"
                  onClick={() => void handleSkipRound()}
                  className="flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                >
                  <SkipForward className="h-3 w-3" />
                  <span>تخطي الأمر</span>
                </button>
              )}
            </div>
            <h2 className="text-lg font-black leading-snug text-[var(--text-primary)] sm:text-2xl lg:text-3xl">
              <span className="ml-2">{gameState.jibha.currentPrompt.emoji}</span>
              {gameState.jibha.currentPrompt.text}
            </h2>
          </div>
        </section>
      )}

      {activeGame === "meen_akthar" &&
        (gameState.meenAkthar.phase === "voting" ||
          gameState.meenAkthar.phase === "reveal") && (
          <MeenAktharBanner
            state={gameState.meenAkthar}
            players={playersList}
            totalRounds={room.settings.totalRounds}
            myId={myId}
            isHost={isHost}
            onRevealEarly={() => revealMeenAktharEarly({ roomCode, hostId: myId })}
          />
        )}

      {activeGame === "bara" &&
        (gameState.bara.phase === "reveal_roles" ||
          gameState.bara.phase === "discussion" ||
          gameState.bara.phase === "voting") && (
          <BaraBanner
            state={gameState.bara}
            players={playersList}
            totalRounds={room.settings.totalRounds}
            myId={myId}
            isHost={isHost}
            onAdvancePhase={(target) =>
              advanceBaraPhase({ roomCode, hostId: myId, targetPhase: target })
            }
          />
        )}

      {/* Main Play Area: Tabletop Session for UNO / Jackaroo OR Persistent 2x2 Camera Grid */}
      {isUnoPlaying ? (
        <UnoTabletop
          state={gameState.uno}
          players={room.players}
          myId={myId}
          myHand={myUnoHand}
          isHostViewer={isHost}
          localStream={localStream}
          remoteStreams={remoteStreams}
          connectionStates={connectionStates}
          isCameraOff={isCameraOff}
          facingMode={facingMode}
          onLocalVideoRef={handleLocalVideoRef}
          onKickPlayer={handleKickPlayer}
          onReconnectPeer={reconnectPeer}
          onCopyInvite={stableCopyInvite}
          onPlayCard={(cardId: string, chosenColor?: UnoColor) =>
            playUnoCard({ roomCode, playerId: myId, cardId, chosenColor })
          }
          onDrawCards={() => drawUnoCards({ roomCode, playerId: myId })}
          onPassAfterDraw={() =>
            passUnoTurnAfterDraw({ roomCode, playerId: myId })
          }
          onCallUno={() => callUno({ roomCode, playerId: myId })}
          onCatchUno={() => catchUnoForgotten({ roomCode, catcherId: myId })}
        />
      ) : isJackarooPlaying ? (
        <JackarooTabletop
          state={gameState.jackaroo}
          players={room.players}
          myId={myId}
          myHand={myJackarooHand}
          isHostViewer={isHost}
          localStream={localStream}
          remoteStreams={remoteStreams}
          connectionStates={connectionStates}
          isCameraOff={isCameraOff}
          facingMode={facingMode}
          onLocalVideoRef={handleLocalVideoRef}
          onKickPlayer={handleKickPlayer}
          onReconnectPeer={reconnectPeer}
          onExchangeCard={(cardId: string) =>
            submitJackarooExchange({ roomCode, playerId: myId, cardId })
          }
          onPlayMove={(cardId: string, move: JackarooMove) =>
            playJackarooMove({ roomCode, playerId: myId, cardId, move })
          }
          onBurnCard={(cardId: string) =>
            burnJackarooCard({ roomCode, playerId: myId, cardId })
          }
        />
      ) : (
        <CameraGrid
          players={playersList}
          myId={myId}
          isHostViewer={isHost}
          localStream={localStream}
          remoteStreams={remoteStreams}
          connectionStates={connectionStates}
          isCameraOff={isCameraOff}
          facingMode={facingMode}
          claimantId={
            activeGame === "jibha" ? gameState.jibha.claim?.playerId ?? null : null
          }
          flashedPlayerId={flashState.playerId}
          flashNonce={flashState.nonce}
          voteSelectable={isTileVoteSelectable}
          votedTargetId={myVotedTargetId}
          disallowSelfVote={activeGame === "bara"}
          voteBadges={voteBadges}
          onSelectVote={handleSelectTileVote}
          onLocalVideoRef={handleLocalVideoRef}
          onKickPlayer={handleKickPlayer}
          onReconnectPeer={reconnectPeer}
          onCopyInvite={stableCopyInvite}
        />
      )}

      {/* Bottom Action Area — Pinned with shrink-0 */}
      <div className="shrink-0 space-y-1.5 sm:space-y-2">
        {/* Jibha Giant Submit Button */}
        {isJibhaActive && (
          <button
            type="button"
            disabled={isClaiming}
            onClick={() => void handleClaim()}
            className="bg-theme-gradient flex w-full shrink-0 items-center justify-center gap-2.5 rounded-2xl py-3.5 text-xl font-black text-[var(--accent-fg)] shadow-lg transition active:scale-[0.97] disabled:opacity-65 sm:gap-3 sm:rounded-3xl sm:py-4 sm:text-2xl lg:py-5 lg:text-3xl"
          >
            <Hand className="h-6 w-6 stroke-[2.75] sm:h-7 sm:w-7 lg:h-8 lg:w-8" />
            <span>
              {isClaiming ? "جاري التقاط اللقطة..." : "جِبْتها! وصلت! 🎯"}
            </span>
          </button>
        )}

        {/* Meen Akthar Bottom Controls */}
        {activeGame === "meen_akthar" &&
          (gameState.meenAkthar.phase === "voting" ||
            gameState.meenAkthar.phase === "reveal") && (
            <MeenAktharBottom
              state={gameState.meenAkthar}
              players={playersList}
              totalRounds={room.settings.totalRounds}
              myId={myId}
              isHost={isHost}
              onVote={(targetPlayerId) =>
                castMeenAktharVote({ roomCode, voterId: myId, targetPlayerId })
              }
              onNextRound={() => nextMeenAktharRound({ roomCode, hostId: myId })}
            />
          )}

        {/* Bara Al-Salfa Bottom Controls */}
        {activeGame === "bara" &&
          (gameState.bara.phase === "reveal_roles" ||
            gameState.bara.phase === "voting") && (
            <BaraBottom
              state={gameState.bara}
              players={playersList}
              myId={myId}
              isHost={isHost}
              onMarkReady={() => markBaraRoleReady({ roomCode, playerId: myId })}
              onAdvancePhase={(target) =>
                advanceBaraPhase({ roomCode, hostId: myId, targetPhase: target })
              }
              onVote={(suspectPlayerId) =>
                castBaraVote({ roomCode, voterId: myId, suspectPlayerId })
              }
            />
          )}

        {/* Unified Lobby Controls */}
        {isInLobby && (
          <LobbyControls
            roomCode={room.code}
            activeGame={activeGame}
            playerCount={playersList.length}
            botCount={botCount}
            settings={room.settings}
            isHost={isHost}
            copiedInvite={copiedInvite}
            onCopyInvite={stableCopyInvite}
            onShareInvite={() => void handleShareInvite()}
            onUpdateSettings={handleUpdateSettings}
            onOpenGameSwitcher={() => setIsGameSwitcherOpen(true)}
            onAddBot={handleAddBot}
            onRemoveBot={handleRemoveBot}
            onStartGame={handleStartGame}
          />
        )}

        {/* Compact Camera & Mic Controls Dock (zero backdrop-blur) */}
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-2.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
          <button
            type="button"
            onClick={toggleMic}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition sm:px-3.5 sm:py-2 ${
              isMicMuted
                ? "bg-rose-500/18 text-rose-500 hover:bg-rose-500/25"
                : "bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
            }`}
          >
            {isMicMuted ? (
              <>
                <MicOff className="h-4 w-4" />
                <span>المايك مكتوم</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4 text-emerald-500" />
                <span>المايك يعمل</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition sm:px-3.5 sm:py-2 ${
              isCameraOff
                ? "bg-rose-500/18 text-rose-500 hover:bg-rose-500/25"
                : "bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
            }`}
          >
            {isCameraOff ? (
              <>
                <VideoOff className="h-4 w-4" />
                <span>الكاميرا مغلقة</span>
              </>
            ) : (
              <>
                <Video className="h-4 w-4 text-[var(--accent-text)]" />
                <span>الكاميرا تعمل</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isSwitchingCamera}
            onClick={() => void handleSwitchCamera()}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-control)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-control-hover)] disabled:opacity-50 sm:px-3.5 sm:py-2"
          >
            <SwitchCamera className="h-4 w-4 text-[var(--accent-text)]" />
            <span>
              {isSwitchingCamera
                ? "جاري التبديل..."
                : facingMode === "user"
                ? "كاميرا خلفية"
                : "كاميرا أمامية"}
            </span>
          </button>
        </div>
      </div>

      {/* Overlays */}
      {activeGame === "jibha" && gameState.jibha.phase === "countdown" && (
        <CountdownOverlay
          roundNumber={gameState.jibha.currentRound}
          totalRounds={room.settings.totalRounds}
          countdownStartedAt={gameState.jibha.countdownStartedAt}
          isHost={isHost}
          onFinishAsHost={handleCountdownFinish}
        />
      )}

      {activeGame === "jibha" &&
        gameState.jibha.phase === "reviewing" &&
        gameState.jibha.claim && (
          <ReviewModal
            claim={gameState.jibha.claim}
            prompt={gameState.jibha.currentPrompt}
            players={room.players}
            myId={myId}
            isHost={isHost}
            claimantLiveStream={
              gameState.jibha.claim.playerId === myId
                ? localStream
                : remoteStreams[gameState.jibha.claim.playerId] ?? null
            }
            isClaimantLocalFront={
              gameState.jibha.claim.playerId === myId && facingMode === "user"
            }
            onVote={handleVote}
            onRequestVar={handleRequestVar}
          />
        )}

      {activeGame === "bara" &&
        (gameState.bara.phase === "outsider_guess" ||
          gameState.bara.phase === "round_result") && (
          <BaraOverlay
            state={gameState.bara}
            players={room.players}
            totalRounds={room.settings.totalRounds}
            myId={myId}
            isHost={isHost}
            onSubmitGuess={(guessedWord) =>
              submitBaraOutsiderGuess({ roomCode, playerId: myId, guessedWord })
            }
            onNextRound={() => nextBaraRound({ roomCode, hostId: myId })}
          />
        )}

      {((activeGame === "jibha" && gameState.jibha.phase === "round_result") ||
        isGameFinished) && (
        <LeaderboardOverlay
          mode={isGameFinished ? "finished" : "round_result"}
          activeGame={activeGame}
          players={playersList}
          currentRound={currentRoundNumber}
          totalRounds={room.settings.totalRounds}
          lastOutcome={
            activeGame === "jibha" ? gameState.jibha.lastRoundOutcome : null
          }
          isHost={isHost}
          onNextRound={handleNextRound}
          onRematch={handleRematch}
          onReturnToLobby={handleReturnToLobby}
          onOpenGameSwitcher={() => setIsGameSwitcherOpen(true)}
        />
      )}

      {activeGame === "uno" && gameState.uno.phase === "round_result" && (
        <UnoRoundResultOverlay
          state={gameState.uno}
          players={playersList}
          isHost={isHost}
          onNewRound={() => startNextUnoRound({ roomCode, hostId: myId })}
          onOpenGameSwitcher={() => setIsGameSwitcherOpen(true)}
          onReturnToLobby={handleReturnToLobby}
        />
      )}

      {activeGame === "jackaroo" &&
        gameState.jackaroo.phase === "round_result" && (
          <JackarooRoundResultOverlay
            state={gameState.jackaroo}
            players={playersList}
            isHost={isHost}
            onNewRound={() =>
              startNextJackarooRound({ roomCode, hostId: myId })
            }
            onOpenGameSwitcher={() => setIsGameSwitcherOpen(true)}
            onReturnToLobby={handleReturnToLobby}
          />
        )}

      {isGameSwitcherOpen && isHost && (
        <GameSwitcherModal
          activeGame={activeGame}
          onSelectGame={handleSwitchGame}
          onClose={() => setIsGameSwitcherOpen(false)}
        />
      )}
    </div>
  );
}
