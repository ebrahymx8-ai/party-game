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
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm">
      <div className="mb-4 rounded-full border border-amber-400/40 bg-amber-400/15 px-5 py-1.5 text-sm font-extrabold text-amber-300">
        الجولة {roundNumber} من {totalRounds} • استعدوا!
      </div>

      <div
        key={step}
        className="animate-pop-in flex flex-col items-center justify-center text-center"
      >
        {step > 0 ? (
          <span className="bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 bg-clip-text text-[8rem] font-black leading-none text-transparent drop-shadow-[0_10px_30px_rgba(245,158,11,0.45)] sm:text-[10rem]">
            {step}
          </span>
        ) : (
          <span className="bg-gradient-to-l from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-6xl font-black tracking-tight text-transparent drop-shadow-[0_10px_30px_rgba(16,185,129,0.5)] sm:text-8xl">
            انطلق! 🚀
          </span>
        )}
      </div>

      <p className="mt-6 text-sm font-semibold text-slate-300">
        راقب الشاشة واستعد للركض!
      </p>
    </div>
  );
}
