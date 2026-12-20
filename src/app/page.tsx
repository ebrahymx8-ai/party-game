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
  GAME_NAME,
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
import { FirebaseConfigWarning } from "@/components/FirebaseConfigWarning";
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
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-4 py-8 sm:py-12">
      <div className="space-y-6">
        {/* Hero */}
        <header className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1.5 text-xs font-bold text-amber-300">
            <Sparkles className="h-4 w-4" />
            <span>أونلاين بالكاميرا • حتى {MAX_PLAYERS} لاعبين</span>
          </div>

          <h1 className="bg-gradient-to-l from-amber-300 via-white to-emerald-300 bg-clip-text text-4xl font-black tracking-tight text-transparent sm:text-5xl">
            {GAME_NAME}
          </h1>

          <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            ثبّت جوالك، افتح الكاميرا مع أصدقائك، واركض تجيب المطلوب قبل الكل!
            أول من يضغط <span className="font-bold text-emerald-400">وصلت!</span>{" "}
            تُلتقط صورته للفوز بالنقطة.
          </p>
        </header>

        <FirebaseConfigWarning />

        {/* Main Card */}
        <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-6">
          {/* Player Name Input */}
          <div className="mb-5 space-y-2">
            <label
              htmlFor="player-name"
              className="block text-sm font-bold text-slate-200"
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
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3.5 text-base font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30"
            />
          </div>

          {/* Mode Tabs */}
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-slate-950/80 p-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("create");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                activeTab === "create"
                  ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20"
                  : "text-slate-400 hover:text-white"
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
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                activeTab === "join"
                  ? "bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20"
                  : "text-slate-400 hover:text-white"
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
                <span className="block text-xs font-bold text-slate-400">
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
                          ? "border-amber-400 bg-amber-400/15 text-amber-300"
                          : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {count} جولات
                    </button>
                  ))}
                </div>
              </div>

              {/* On Reject setting */}
              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">
                  عند رفض لقطة اللاعب
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOnRejectBehavior("resume")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      onRejectBehavior === "resume"
                        ? "border-emerald-400 bg-emerald-400/15 text-emerald-300"
                        : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    استئناف نفس الجولة
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnRejectBehavior("next_round")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      onRejectBehavior === "next_round"
                        ? "border-emerald-400 bg-emerald-400/15 text-emerald-300"
                        : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    الانتقال للأمر التالي
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm font-semibold text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-400 to-orange-500 py-4 text-lg font-black text-slate-950 shadow-xl shadow-amber-500/20 transition active:scale-[0.98] disabled:opacity-60"
              >
                <Flame className="h-5 w-5" />
                <span>{isSubmitting ? "جاري إنشاء الغرفة..." : "أنشئ غرفة وابدأ"}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="room-code"
                  className="block text-xs font-bold text-slate-400"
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
                  className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3.5 text-center font-mono text-2xl font-black tracking-[0.25em] text-emerald-300 placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm font-semibold text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-400 to-teal-500 py-4 text-lg font-black text-slate-950 shadow-xl shadow-emerald-500/20 transition active:scale-[0.98] disabled:opacity-60"
              >
                <LogIn className="h-5 w-5" />
                <span>{isSubmitting ? "جاري الدخول..." : "دخول الغرفة"}</span>
              </button>
            </form>
          )}
        </section>

        {/* Quick How-To Strip */}
        <section className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3">
            <Camera className="mx-auto mb-1.5 h-5 w-5 text-amber-400" />
            <p className="text-xs font-bold text-slate-200">1. افتح الكاميرا</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              بث مباشر حتى 4 لاعبين
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3">
            <Zap className="mx-auto mb-1.5 h-5 w-5 text-emerald-400" />
            <p className="text-xs font-bold text-slate-200">2. اركض وجيبه</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              أكثر من 50 تحدي سريع
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3">
            <Trophy className="mx-auto mb-1.5 h-5 w-5 text-pink-400" />
            <p className="text-xs font-bold text-slate-200">3. اضغط وصلت!</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              تُثبّت لقطتك وتأخذ النقطة
            </p>
          </div>
        </section>

        <footer className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <Users className="h-3.5 w-3.5" />
          <span>مُصمم للهواتف والكمبيوتر • شارك رابط الغرفة وابدأ فوراً</span>
        </footer>
      </div>
    </main>
  );
}
