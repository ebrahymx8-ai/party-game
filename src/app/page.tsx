"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Flame,
  LogIn,
  PlusCircle,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import {
  DEFAULT_ROUNDS,
  MAX_PLAYERS,
  ROUND_OPTIONS,
} from "@/lib/constants";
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
import type { RejectBehavior } from "@/types/game";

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
  const [roomCode, setRoomCode] = useState("");
  const [activeTab, setActiveTab] = useState<"create" | "join">("create");
  const [totalRounds, setTotalRounds] = useState<number>(DEFAULT_ROUNDS);
  const [onRejectBehavior, setOnRejectBehavior] =
    useState<RejectBehavior>("resume");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        totalRounds,
        onRejectBehavior,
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
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-4 py-6 sm:py-10">
      <div className="space-y-5">
        {/* Theme & Mode Selector */}
        <ThemeSwitcher variant="full" />

        {/* Hero */}
        <header className="flex flex-col items-center space-y-3 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] px-4 py-1.5 text-xs font-bold text-[var(--accent-text)]">
            <Sparkles className="h-4 w-4" />
            <span>أونلاين بالكاميرا • حتى {MAX_PLAYERS} لاعبين</span>
          </div>

          <BrandLogo size="lg" showTagline asHeading />

          <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            ثبّت جوالك، افتح الكاميرا مع أصدقائك، واركض تجيب المطلوب قبل الكل!
            أول من يضغط{" "}
            <span className="font-extrabold text-[var(--accent-text)]">
              جِبْتها! وصلت!
            </span>{" "}
            تُلتقط صورته للفوز بالنقطة.
          </p>
        </header>

        <FirebaseConfigWarning />

        {/* Main Card */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl shadow-black/20 backdrop-blur-md sm:p-6">
          {/* Player Name Input */}
          <div className="mb-5 space-y-2">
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
              className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-3.5 text-base font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-mid)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
            />
          </div>

          {/* Mode Tabs */}
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("create");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                activeTab === "create"
                  ? "bg-theme-gradient text-[var(--accent-fg)] shadow-theme-glow"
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
                  ? "bg-theme-gradient text-[var(--accent-fg)] shadow-theme-glow"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <LogIn className="h-4 w-4" />
              <span>انضمام برمز</span>
            </button>
          </div>

          {activeTab === "create" ? (
            <form onSubmit={handleCreateRoom} className="space-y-4">
              {/* Rounds selector */}
              <div className="space-y-2">
                <span className="block text-xs font-bold text-[var(--text-muted)]">
                  عدد الجولات
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {ROUND_OPTIONS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setTotalRounds(count)}
                      className={`rounded-xl border py-2.5 text-sm font-extrabold transition ${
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

              {/* On Reject setting */}
              <div className="space-y-2">
                <span className="block text-xs font-bold text-[var(--text-muted)]">
                  عند رفض لقطة اللاعب
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOnRejectBehavior("resume")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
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
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      onRejectBehavior === "next_round"
                        ? "border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-text)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    الانتقال للأمر التالي
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-sm font-semibold text-rose-500">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-theme-gradient shadow-theme-glow flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-lg font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <Flame className="h-5 w-5" />
                <span>
                  {isSubmitting ? "جاري إنشاء الغرفة..." : "أنشئ غرفة وابدأ"}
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
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-3.5 text-center font-mono text-2xl font-black tracking-[0.25em] text-[var(--accent-text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-mid)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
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
                className="bg-theme-gradient shadow-theme-glow flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-lg font-black text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <LogIn className="h-5 w-5" />
                <span>{isSubmitting ? "جاري الدخول..." : "دخول الغرفة"}</span>
              </button>
            </form>
          )}
        </section>

        {/* Quick How-To Strip */}
        <section className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <Camera className="mx-auto mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
            <p className="text-xs font-bold text-[var(--text-primary)]">
              1. افتح الكاميرا
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              بث مباشر حتى 4 لاعبين
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <Zap className="mx-auto mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
            <p className="text-xs font-bold text-[var(--text-primary)]">
              2. اركض وجيبه
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              أكثر من 50 تحدي سريع
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <Trophy className="mx-auto mb-1.5 h-5 w-5 text-[var(--accent-text)]" />
            <p className="text-xs font-bold text-[var(--text-primary)]">
              3. اضغط جِبْتها!
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              لقطة فورية ومراجعة VAR
            </p>
          </div>
        </section>

        <footer className="flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)]">
          <Users className="h-3.5 w-3.5" />
          <span>مُصمم للهواتف والكمبيوتر • شارك رابط الغرفة وابدأ فوراً</span>
        </footer>
      </div>
    </main>
  );
}
