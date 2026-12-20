"use client";

import { useEffect, useRef, useState } from "react";
import { COUNTDOWN_SECONDS } from "@/lib/constants";
import { soundFX } from "@/lib/sound";

interface CountdownOverlayProps {
  roundNumber: number;
  totalRounds: number;
  countdownStartedAt: number | null;
  isHost: boolean;
  onFinishAsHost: () => void;
}

export function CountdownOverlay({
  roundNumber,
  totalRounds,
  countdownStartedAt,
  isHost,
  onFinishAsHost,
}: CountdownOverlayProps) {
  const [step, setStep] = useState<number>(COUNTDOWN_SECONDS);
  const finishedRef = useRef(false);
  const lastSoundStepRef = useRef<number | null>(null);

  useEffect(() => {
    finishedRef.current = false;
    lastSoundStepRef.current = null;
    const startMs = countdownStartedAt ?? Date.now();

    const update = () => {
      const elapsedSec = (Date.now() - startMs) / 1000;
      const remaining = Math.ceil(COUNTDOWN_SECONDS - elapsedSec);
      const clamped = remaining > 0 ? remaining : 0;

      setStep(clamped);

      if (lastSoundStepRef.current !== clamped) {
        lastSoundStepRef.current = clamped;
        if (clamped > 0) {
          soundFX.countdownTick();
        } else {
          soundFX.roundGo();
        }
      }

      if (elapsedSec >= COUNTDOWN_SECONDS + 0.55 && !finishedRef.current) {
        finishedRef.current = true;
        if (isHost) {
          onFinishAsHost();
        }
      }
    };

    update();
    const interval = setInterval(update, 120);
    return () => clearInterval(interval);
  }, [countdownStartedAt, isHost, onFinishAsHost]);

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[var(--overlay-backdrop)] px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
      <div className="mb-3 shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--bg-surface-solid)] px-5 py-1.5 text-sm font-extrabold text-[var(--accent-text)] shadow-lg sm:mb-4">
        الجولة {roundNumber} من {totalRounds} • استعدوا!
      </div>

      <div
        key={step}
        className="animate-pop-in flex flex-col items-center justify-center text-center"
      >
        {step > 0 ? (
          <span className="text-theme-gradient text-[6.5rem] font-black leading-none drop-shadow-[0_10px_30px_var(--accent-glow)] sm:text-[9rem]">
            {step}
          </span>
        ) : (
          <span className="text-theme-gradient text-5xl font-black tracking-tight drop-shadow-[0_10px_30px_var(--accent-glow)] sm:text-7xl">
            انطلق! 🚀
          </span>
        )}
      </div>

      <p className="mt-5 shrink-0 rounded-full bg-slate-950/65 px-4 py-1.5 text-sm font-bold text-white">
        راقب الشاشة واستعد للركض!
      </p>
    </div>
  );
}
