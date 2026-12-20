// Lightweight Web Audio API sound synthesizer — no external audio files needed

class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined" || this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    durationMs: number,
    type: OscillatorType = "sine",
    volume = 0.16,
    delayMs = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const startTime = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationMs / 1000 + 0.02);
  }

  countdownTick() {
    this.playTone(520, 110, "triangle", 0.18);
  }

  roundGo() {
    this.playTone(784, 140, "triangle", 0.2, 0);
    this.playTone(1046.5, 240, "triangle", 0.22, 110);
  }

  shutterClick() {
    this.playTone(1320, 45, "triangle", 0.16, 0);
    this.playTone(880, 70, "sine", 0.12, 35);
  }

  claimBuzz() {
    this.playTone(660, 120, "square", 0.12, 0);
    this.playTone(880, 200, "square", 0.14, 100);
  }

  accepted() {
    this.playTone(523.25, 110, "sine", 0.18, 0);
    this.playTone(659.25, 110, "sine", 0.18, 90);
    this.playTone(783.99, 220, "sine", 0.2, 180);
  }

  rejected() {
    this.playTone(300, 140, "sawtooth", 0.12, 0);
    this.playTone(210, 260, "sawtooth", 0.12, 130);
  }

  victory() {
    this.playTone(523.25, 120, "triangle", 0.2, 0);
    this.playTone(659.25, 120, "triangle", 0.2, 110);
    this.playTone(783.99, 120, "triangle", 0.2, 220);
    this.playTone(1046.5, 380, "triangle", 0.24, 330);
  }
}

export const soundFX = new SoundEffects();
