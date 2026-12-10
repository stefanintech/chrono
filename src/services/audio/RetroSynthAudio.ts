type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export type RetroCueType =
  | 'click'
  | 'start'
  | 'pause'
  | 'reset'
  | 'focusComplete'
  | 'breakComplete';

export class RetroSynthAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor(initialMuted: boolean = false) {
    this.muted = initialMuted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private scheduleTone(
    ctx: AudioContext,
    frequency: number,
    startTime: number,
    duration: number,
    waveform: OscillatorType,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = waveform;
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  play(cue: RetroCueType, forcePlay: boolean = false): void {
    if (this.muted && !forcePlay) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (cue) {
      case 'click': {
        this.scheduleTone(ctx, 1180, now, 0.04, 'square', 0.04);
        break;
      }
      case 'start': {
        this.scheduleTone(ctx, 523.25, now, 0.07, 'triangle', 0.08);
        this.scheduleTone(ctx, 783.99, now + 0.065, 0.09, 'triangle', 0.09);
        break;
      }
      case 'pause': {
        this.scheduleTone(ctx, 587.33, now, 0.07, 'triangle', 0.07);
        this.scheduleTone(ctx, 392.0, now + 0.065, 0.09, 'triangle', 0.06);
        break;
      }
      case 'reset': {
        this.scheduleTone(ctx, 440, now, 0.06, 'sawtooth', 0.05);
        this.scheduleTone(ctx, 293.66, now + 0.055, 0.09, 'sawtooth', 0.045);
        break;
      }
      case 'focusComplete': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const offset = idx * 0.095;
          const dur = idx === notes.length - 1 ? 0.38 : 0.14;
          this.scheduleTone(ctx, freq, now + offset, dur, 'square', 0.075);
          this.scheduleTone(ctx, freq * 0.5, now + offset, dur, 'triangle', 0.06);
        });
        break;
      }
      case 'breakComplete': {
        this.scheduleTone(ctx, 440.0, now, 0.11, 'triangle', 0.08);
        this.scheduleTone(ctx, 659.25, now + 0.11, 0.11, 'triangle', 0.08);
        this.scheduleTone(ctx, 880.0, now + 0.22, 0.28, 'sine', 0.09);
        break;
      }
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}