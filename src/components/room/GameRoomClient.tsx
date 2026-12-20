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
import {
  getOrCreatePlayerId,
  getSavedPlayerName,
  savePlayerName,
} from "@/lib/playerIdentity";
import { PROMPT_CATEGORY_LABELS } from "@/lib/prompts";
import {
  activateRound,
  castVote,
  claimRound,
  joinRoom,
  kickPlayer,
  leaveRoom,
  normalizeRoomCode,
  requestVarReview,
  returnToLobby,
  skipRound,
  startGame,
  startNextRound,
  subscribeToRoom,
  updateRoomSettings,
} from "@/lib/roomService";
import { captureVideoSnapshot } from "@/lib/snapshot";
import { soundFX } from "@/lib/sound";
import { useLocalMedia } from "@/hooks/useLocalMedia";
import { useWebRTCMesh } from "@/hooks/useWebRTCMesh";
import { BrandLogo } from "@/components/BrandLogo";
import { FirebaseConfigWarning } from "@/components/FirebaseConfigWarning";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { CameraGrid } from "@/components/room/CameraGrid";
import { CountdownOverlay } from "@/components/room/CountdownOverlay";
import { LeaderboardOverlay } from "@/components/room/LeaderboardOverlay";
import { LobbyControls } from "@/components/room/LobbyControls";
import { ReviewModal } from "@/components/room/ReviewModal";
import type { RoomData, RoomPhase, RoomSettings, VoteDecision } from "@/types/game";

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

  const [room, setRoom] = useState<RoomData | null>(null);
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
  const [flashState, setFlashState] = useState<{
    playerId: string | null;
    nonce: number;
  }>({ playerId: null, nonce: 0 });

  const localVideoElRef = useRef<HTMLVideoElement | null>(null);
  const prevPhaseRef = useRef<RoomPhase | null>(null);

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

  // Subscribe to Firestore room document & handle phase transition effects
  useEffect(() => {
    if (!firebaseReady || !roomCode) {
      return;
    }

    const unsubscribe = subscribeToRoom(
      roomCode,
      (data) => {
        if (data) {
          const prev = prevPhaseRef.current;
          const curr = data.phase;

          if (prev && prev !== curr) {
            if (curr === "reviewing") {
              soundFX.claimBuzz();
              if (data.claim?.playerId) {
                triggerShutterFlash(data.claim.playerId);
              }
            } else if (prev === "reviewing" && curr === "active") {
              soundFX.rejected();
              if (data.lastRejectedNotice) {
                showToast(
                  `❌ تم رفض لقطة ${data.lastRejectedNotice.playerName} — الجولة مستمرة!`
                );
              }
            } else if (curr === "round_result") {
              if (data.lastRoundOutcome?.reason === "accepted") {
                soundFX.accepted();
              } else {
                soundFX.rejected();
              }
            } else if (curr === "finished") {
              soundFX.victory();
            }
          }
          prevPhaseRef.current = curr;
        }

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
  }, [firebaseReady, roomCode, showToast, triggerShutterFlash]);

  const isKicked = Boolean(
    room && myId && room.kickedPlayerIds?.includes(myId)
  );
  const isJoined = Boolean(room && myId && room.players[myId] && !isKicked);
  const isHost = Boolean(room && myId && room.hostId === myId);

  const playersList = useMemo(
    () => (room ? Object.values(room.players) : []),
    [room]
  );

  const peerIds = useMemo(
    () => playersList.filter((p) => p.id !== myId).map((p) => p.id),
    [playersList, myId]
  );

  // Local Camera & Microphone (always stays live during snapshot review)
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

  const handleKickPlayer = async (targetPlayerId: string) => {
    if (!isHost) return;
    try {
      await kickPlayer({
        roomCode,
        hostId: myId,
        targetPlayerId,
      });
      showToast("تم طرد اللاعب من الغرفة.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "تعذر طرد اللاعب.");
    }
  };

  const handleUpdateSettings = async (nextSettings: RoomSettings) => {
    if (!isHost) return;
    await updateRoomSettings({ roomCode, settings: nextSettings });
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
    if (!room || room.phase !== "active" || isClaiming) return;
    setIsClaiming(true);
    try {
      // Instant visual shutter flash + click while keeping live video running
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
          className="bg-theme-gradient shadow-theme-glow flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-black text-[var(--accent-fg)] transition"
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
          className="bg-theme-gradient shadow-theme-glow flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-black text-[var(--accent-fg)] transition"
        >
          <Home className="h-4 w-4" />
          <span>العودة للصفحة الرئيسية</span>
        </Link>
      </main>
    );
  }

  if (!isJoined) {
    const isFull = playersList.length >= MAX_PLAYERS;
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-8">
        <ThemeSwitcher variant="full" />
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl">
          <div className="mb-5 flex flex-col items-center text-center">
            <BrandLogo size="md" />
            <h1 className="mt-3 text-2xl font-black text-[var(--text-primary)]">
              انضمام إلى الغرفة{" "}
              <span dir="ltr" className="font-mono text-[var(--accent-text)]">
                {room.code}
              </span>
            </h1>
            <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
              اللاعبون الحاليون: {playersList.length} / {MAX_PLAYERS}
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
                className="bg-theme-gradient shadow-theme-glow w-full rounded-2xl py-3.5 text-base font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                {isJoining ? "جاري الدخول..." : "دخول وفتح الكاميرا"}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  // --- Main In-Room Game Interface ---

  const isActiveRound = room.phase === "active";

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:gap-2.5 sm:px-4">
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 backdrop-blur-md sm:px-3 sm:py-2">
        <div className="flex items-center gap-2">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent-border)]"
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
          {room.phase !== "lobby" && (
            <span className="rounded-xl bg-[var(--accent-soft-bg)] px-2.5 py-1 text-xs font-extrabold text-[var(--accent-text)]">
              جولة {room.currentRound}/{room.settings.totalRounds}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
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
            className="flex items-center gap-1 rounded-xl bg-rose-500/15 px-2.5 py-2 text-xs font-bold text-rose-500 transition hover:bg-rose-500 hover:text-white"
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
        <div className="fixed left-1/2 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] z-50 -translate-x-1/2 rounded-full border border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-4 py-2 text-xs font-extrabold text-[var(--accent-text)] shadow-2xl sm:text-sm">
          {toastMessage}
        </div>
      )}

      {/* Active Round Prompt Banner — Pinned with shrink-0 so it never clips on iPad Portrait/Landscape */}
      {isActiveRound && room.currentPrompt && (
        <section className="animate-pop-in relative shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 py-2 text-center shadow-theme-glow backdrop-blur-md sm:px-4 sm:py-2.5 lg:py-3">
          <div className="pointer-events-none absolute inset-0 bg-[var(--accent-soft-bg)]" />
          <div className="relative">
            <div className="mb-0.5 flex items-center justify-center gap-2 sm:mb-1">
              <span className="bg-theme-gradient rounded-full px-2.5 py-0.5 text-[11px] font-black text-[var(--accent-fg)]">
                {PROMPT_CATEGORY_LABELS[room.currentPrompt.category]}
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
              <span className="ml-2">{room.currentPrompt.emoji}</span>
              {room.currentPrompt.text}
            </h2>
          </div>
        </section>
      )}

      {/* 2x2 Camera Grid */}
      <CameraGrid
        players={playersList}
        myId={myId}
        isHostViewer={isHost}
        localStream={localStream}
        remoteStreams={remoteStreams}
        connectionStates={connectionStates}
        isCameraOff={isCameraOff}
        facingMode={facingMode}
        claimantId={room.claim?.playerId ?? null}
        flashedPlayerId={flashState.playerId}
        flashNonce={flashState.nonce}
        onLocalVideoRef={handleLocalVideoRef}
        onKickPlayer={handleKickPlayer}
        onReconnectPeer={reconnectPeer}
        onCopyInvite={() => void handleCopyInvite()}
      />

      {/* Bottom Action Area — Pinned with shrink-0 so submit button & media controls always remain visible */}
      <div className="shrink-0 space-y-1.5 sm:space-y-2">
        {/* Giant "جِبْتها! وصلت!" Button — ONLY during active round */}
        {isActiveRound && (
          <button
            type="button"
            disabled={isClaiming}
            onClick={() => void handleClaim()}
            className="bg-theme-gradient animate-pulse-glow flex w-full shrink-0 items-center justify-center gap-2.5 rounded-2xl py-3.5 text-xl font-black text-[var(--accent-fg)] shadow-2xl transition active:scale-[0.97] disabled:opacity-65 sm:gap-3 sm:rounded-3xl sm:py-4 sm:text-2xl lg:py-5 lg:text-3xl"
          >
            <Hand className="h-6 w-6 stroke-[2.75] sm:h-7 sm:w-7 lg:h-8 lg:w-8" />
            <span>{isClaiming ? "جاري التقاط اللقطة..." : "جِبْتها! وصلت! 🎯"}</span>
          </button>
        )}

        {/* Lobby Controls */}
        {room.phase === "lobby" && (
          <LobbyControls
            roomCode={room.code}
            playerCount={playersList.length}
            settings={room.settings}
            isHost={isHost}
            copiedInvite={copiedInvite}
            onCopyInvite={() => void handleCopyInvite()}
            onShareInvite={() => void handleShareInvite()}
            onUpdateSettings={handleUpdateSettings}
            onStartGame={handleStartGame}
          />
        )}

        {/* Compact Camera & Mic Controls Dock */}
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 backdrop-blur-md sm:gap-2 sm:px-3 sm:py-2">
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

      {/* Phase Overlays */}
      {room.phase === "countdown" && (
        <CountdownOverlay
          roundNumber={room.currentRound}
          totalRounds={room.settings.totalRounds}
          countdownStartedAt={room.countdownStartedAt}
          isHost={isHost}
          onFinishAsHost={handleCountdownFinish}
        />
      )}

      {room.phase === "reviewing" && room.claim && (
        <ReviewModal
          claim={room.claim}
          prompt={room.currentPrompt}
          players={room.players}
          myId={myId}
          isHost={isHost}
          claimantLiveStream={
            room.claim.playerId === myId
              ? localStream
              : remoteStreams[room.claim.playerId] ?? null
          }
          isClaimantLocalFront={
            room.claim.playerId === myId && facingMode === "user"
          }
          onVote={handleVote}
          onRequestVar={handleRequestVar}
        />
      )}

      {(room.phase === "round_result" || room.phase === "finished") && (
        <LeaderboardOverlay
          mode={room.phase}
          players={playersList}
          currentRound={room.currentRound}
          totalRounds={room.settings.totalRounds}
          lastOutcome={room.lastRoundOutcome}
          isHost={isHost}
          onNextRound={handleNextRound}
          onRematch={handleRematch}
          onReturnToLobby={handleReturnToLobby}
        />
      )}
    </div>
  );
}
