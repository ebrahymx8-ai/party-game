"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  LogIn,
  PlusCircle,
  Sparkles,
  Users,
} from "lucide-react";
import {
  DEFAULT_ROUNDS,
  MAX_PLAYERS,
  ROUND_OPTIONS,
} from "@/lib/constants";
import { GAME_CATALOG, getGameMeta, isPlayableGame } from "@/lib/games";
import {
  getOrCreatePlayerId,
  getSavedPlayerName,
  savePlayerName,
} from "@/lib/playerIdentity";
import {
  createRoom,
  joinRoom,
  normalizeRoomCode,
} from "@/lib/roomService";
import { BrandLogo } from "@/components/BrandLogo";
import { FirebaseConfigWarning } from "@/components/FirebaseConfigWarning";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import type { JackarooMode, PlayableGameId, RejectBehavior } from "@/types/game";

const emptySubscribe = () => () => {};

export default function HomePage() {
  const router = useRouter();
  const savedName = useSyncExternalStore(
    emptySubscribe,
    getSavedPlayerName,
    () => ""
  );
  const [nameInput, setNameInput] = useState<string | null>(null);
  const playerName = nameInput ?? savedName;
  const [selectedGame, setSelectedGame] = useState<PlayableGameId>("jibha");
  const [roomCode, setRoomCode] = useState("");
  const [activeTab, setActiveTab] = useState<"create" | "join">("create");
  const [totalRounds, setTotalRounds] = useState<number>(DEFAULT_ROUNDS);
  const [onRejectBehavior, setOnRejectBehavior] =
    useState<RejectBehavior>("resume");
  const [jackarooMode, setJackarooMode] = useState<JackarooMode>("teams");
  const [jackarooIncludeJokers, setJackarooIncludeJokers] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const featuredGame = GAME_CATALOG[0];
  const otherGames = GAME_CATALOG.slice(1);
  const selectedGameMeta = getGameMeta(selectedGame);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = playerName.trim();
    if (!trimmed) {
      setError("اكتب اسمك أولاً للبدء!");
      return;
    }

    setIsSubmitting(true);
    try {
      const playerId = getOrCreatePlayerId();
      savePlayerName(trimmed);
      const code = await createRoom({
        playerId,
        playerName: trimmed,
        activeGame: selectedGame,
        totalRounds,
        onRejectBehavior,
        jackarooMode,
        jackarooIncludeJokers,
      });
      router.push(`/room/${code}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "حدث خطأ أثناء إنشاء الغرفة."
      );
      setIsSubmitting(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = playerName.trim();
    const code = normalizeRoomCode(roomCode);
    if (!trimmed) {
      setError("اكتب اسمك أولاً!");
      return;
    }
    if (!code) {
      setError("أدخل رمز الغرفة!");
      return;
    }

    setIsSubmitting(true);
    try {
      const playerId = getOrCreatePlayerId();
      savePlayerName(trimmed);
      await joinRoom({
        roomCode: code,
        playerId,
        playerName: trimmed,
      });
      router.push(`/room/${code}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذر الانضمام إلى الغرفة."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-4 py-6 sm:py-10">
      <div className="space-y-5">
        {/* Theme & Mode Selector */}
        <ThemeSwitcher variant="full" />

        {/* Hero */}
        <header className="flex flex-col items-center space-y-2.5 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] px-4 py-1 text-xs font-bold text-[var(--accent-text)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>غرفة واحدة وكاميرات مباشرة • حتى {MAX_PLAYERS} لاعبين</span>
          </div>

          <BrandLogo size="lg" showTagline asHeading />
        </header>

        <FirebaseConfigWarning />

        {/* Hub Games Selector: Featured Primary Game + Other Games */}
        <section className="space-y-3">
          {/* Primary Featured Card: جِيبها */}
          <button
            type="button"
            onClick={() => {
              setSelectedGame("jibha");
              setActiveTab("create");
            }}
            className={`relative w-full overflow-hidden rounded-3xl border-2 p-4 text-right transition sm:p-5 ${
              selectedGame === "jibha"
                ? "border-[var(--accent-mid)] bg-[var(--bg-surface-solid)] shadow-theme-glow"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] hover:border-[var(--accent-border)]"
            }`}
          >
            <div className="pointer-events-none absolute inset-0 bg-[var(--accent-soft-bg)] opacity-70" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="bg-theme-gradient inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-black text-[var(--accent-fg)]">
                    <Flame className="h-3 w-3" />
                    <span>{featuredGame.shortTag}</span>
                  </span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                    {featuredGame.badgeText}
                  </span>
                </div>
                <h2 className="flex items-center gap-2 text-2xl font-black text-[var(--text-primary)] sm:text-3xl">
                  <span>{featuredGame.emoji}</span>
                  <span>{featuredGame.name}</span>
                </h2>
                <p className="max-w-lg text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                  {featuredGame.description}
                </p>
              </div>

              <div
                className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                  selectedGame === "jibha"
                    ? "bg-theme-gradient border-transparent text-[var(--accent-fg)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-transparent"
                }`}
              >
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
          </button>

          {/* Other Games Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-secondary)] sm:text-sm">
                <Gamepad2 className="h-4 w-4 text-[var(--accent-text)]" />
                <span>ألعاب أخرى في نفس الغرفة</span>
              </h3>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                يمكنك التبديل بينها دون قطع الكاميرا
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {otherGames.map((game) => {
                const isSelected = selectedGame === game.id;
                const playable = game.enabled && isPlayableGame(game.id);
                return (
                  <button
                    key={game.id}
                    type="button"
                    disabled={!playable}
                    onClick={() => {
                      if (playable) {
                        setSelectedGame(game.id as PlayableGameId);
                        setActiveTab("create");
                      }
                    }}
                    className={`flex flex-col justify-between rounded-2xl border-2 p-3 text-right transition sm:p-3.5 ${
                      !playable
                        ? "cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-75"
                        : isSelected
                        ? "border-[var(--accent-mid)] bg-[var(--bg-surface-solid)] shadow-theme-glow"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] hover:border-[var(--accent-border)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-2xl leading-none">{game.emoji}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                          playable
                            ? isSelected
                              ? "bg-theme-gradient text-[var(--accent-fg)]"
                              : "bg-emerald-500/15 text-emerald-500"
                            : "bg-[var(--bg-control)] text-[var(--text-muted)]"
                        }`}
                      >
                        {!playable && <Clock className="h-2.5 w-2.5" />}
                        <span>
                          {isSelected ? "مختارة ✓" : game.badgeText}
                        </span>
                      </span>
                    </div>

                    <div className="mt-2">
                      <p className="text-sm font-black text-[var(--text-primary)] sm:text-base">
                        {game.name}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                        {game.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Create / Join Room Card */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-5 shadow-xl shadow-black/15 sm:p-6">
          {/* Player Name Input */}
          <div className="mb-4 space-y-1.5">
            <label
              htmlFor="player-name"
              className="block text-sm font-bold text-[var(--text-primary)]"
            >
              اسمك في اللعبة
            </label>
            <input
              id="player-name"
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="مثال: إبراهيم، سارة، فهد..."
              className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-3 text-base font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-mid)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
            />
          </div>

          {/* Mode Tabs */}
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("create");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                activeTab === "create"
                  ? "bg-theme-gradient text-[var(--accent-fg)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              <span>إنشاء غرفة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("join");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                activeTab === "join"
                  ? "bg-theme-gradient text-[var(--accent-fg)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <LogIn className="h-4 w-4" />
              <span>انضمام برمز</span>
            </button>
          </div>

          {activeTab === "create" ? (
            <form onSubmit={handleCreateRoom} className="space-y-4">
              {/* Selected Game Summary */}
              <div className="flex items-center justify-between rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[var(--text-secondary)]">
                  اللعبة المختارة للبدء:
                </span>
                <span className="font-black text-[var(--accent-text)]">
                  {selectedGameMeta.emoji} {selectedGameMeta.name}
                </span>
              </div>

              {/* Rounds selector OR UNO / Jackaroo custom settings */}
              {selectedGame === "uno" ? (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-bold leading-relaxed text-[var(--text-secondary)]">
                  🃏 جلسة طاولة دائرية • 7 أوراق خاصة لكل لاعب • تكديس السحب
                  مقتصر على <span className="text-[var(--accent-text)]">+2 و +4</span>{" "}
                  فقط • زر UNO! واعتراض (+2).
                </div>
              ) : selectedGame === "jackaroo" ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-[var(--text-muted)]">
                      نظام اللعب في جاكارو
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setJackarooMode("teams")}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          jackarooMode === "teams"
                            ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        فرق (2 ضد 2 المتقابلين)
                      </button>
                      <button
                        type="button"
                        onClick={() => setJackarooMode("solo")}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          jackarooMode === "solo"
                            ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        فردي (الكل ضد الكل)
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-[var(--text-muted)]">
                      أوراق الجوكر في الرزمة
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setJackarooIncludeJokers(true)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          jackarooIncludeJokers
                            ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        مع الجوكر (108 أوراق)
                      </button>
                      <button
                        type="button"
                        onClick={() => setJackarooIncludeJokers(false)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          !jackarooIncludeJokers
                            ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        بدون جوكر (104 أوراق)
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[var(--text-muted)]">
                    عدد الجولات
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {ROUND_OPTIONS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setTotalRounds(count)}
                        className={`rounded-xl border py-2 text-sm font-extrabold transition ${
                          totalRounds === count
                            ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        {count} جولات
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* On Reject setting (specific to Jibha) */}
              {selectedGame === "jibha" && (
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[var(--text-muted)]">
                    عند رفض لقطة اللاعب في جِيبها
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOnRejectBehavior("resume")}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        onRejectBehavior === "resume"
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      استئناف نفس الجولة
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnRejectBehavior("next_round")}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        onRejectBehavior === "next_round"
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      الانتقال للأمر التالي
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-sm font-semibold text-rose-500">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-theme-gradient shadow-theme-glow flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-lg font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <Flame className="h-5 w-5" />
                <span>
                  {isSubmitting
                    ? "جاري إنشاء الغرفة..."
                    : `أنشئ غرفة (${selectedGameMeta.name})`}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="room-code"
                  className="block text-xs font-bold text-[var(--text-muted)]"
                >
                  رمز الغرفة (5 أحرف أو أرقام)
                </label>
                <input
                  id="room-code"
                  type="text"
                  dir="ltr"
                  maxLength={6}
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(normalizeRoomCode(e.target.value))
                  }
                  placeholder="ABC23"
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.25em] text-[var(--accent-text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-mid)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-sm font-semibold text-rose-500">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-theme-gradient shadow-theme-glow flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-lg font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <LogIn className="h-5 w-5" />
                <span>{isSubmitting ? "جاري الدخول..." : "دخول الغرفة"}</span>
              </button>
            </form>
          )}
        </section>

        <footer className="flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)]">
          <Users className="h-3.5 w-3.5" />
          <span>مُصمم للهواتف والآيباد والكمبيوتر • بدّل بين الألعاب بنفس البث</span>
        </footer>
      </div>
    </main>
  );
}
