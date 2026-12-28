/**
 * Cadence sound engine — every cue is synthesised live with the Web Audio API
 * (no audio assets). Tones are tuned to a C-major / pentatonic palette so that
 * successive actions sound musical, and clearing a queue resolves to a literal
 * cadence (V → I).
 */

export type SoundCue =
  | "tick"
  | "select"
  | "toggle"
  | "launch"
  | "revise-day0"
  | "revise-day3"
  | "revise-weekly"
  | "solidify"
  | "revise-monthly"
  | "cadence"
  | "levelup"
  | "achievement"
  | "error";

const NOTE: Record<string, number> = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
};

/** Major pentatonic ladder used for streak / combo feedback. */
const PENTATONIC = [NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.C6, NOTE.D6, NOTE.E6, NOTE.G6];

interface ToneOptions {
  freq: number;
  at?: number; // seconds offset from now
  duration?: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  /** Adds a quiet octave-up partial for a bell-like shimmer. */
  shimmer?: boolean;
  /** Glide to this frequency over the duration. */
  glideTo?: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private wet: GainNode | null = null;
  private lastTickAt = 0;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);

      // A soft feedback-delay "room" so chimes ring out a little.
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      const damp = ctx.createBiquadFilter();
      damp.type = "lowpass";
      damp.frequency.value = 2600;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      wet.connect(delay);
      delay.connect(damp);
      damp.connect(feedback);
      feedback.connect(delay);
      damp.connect(master);

      this.ctx = ctx;
      this.master = master;
      this.wet = wet;
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone({
    freq,
    at = 0,
    duration = 0.6,
    type = "sine",
    gain = 0.18,
    attack = 0.008,
    shimmer = false,
    glideTo,
  }: ToneOptions) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.wet) return;
    const start = ctx.currentTime + at;
    const end = start + duration;

    const voice = (f: number, g: number, t: OscillatorType) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = t;
      osc.frequency.setValueAtTime(f, start);
      if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo * (f / freq), end);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(g, start + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(env);
      env.connect(this.master!);
      env.connect(this.wet!);
      osc.start(start);
      osc.stop(end + 0.05);
    };

    voice(freq, gain, type);
    if (shimmer) voice(freq * 2, gain * 0.22, "sine");
  }

  play(cue: SoundCue) {
    const ctx = this.ensure();
    if (!ctx) return;

    switch (cue) {
      case "tick": {
        const now = performance.now();
        if (now - this.lastTickAt < 70) return;
        this.lastTickAt = now;
        this.tone({ freq: 2093, duration: 0.05, gain: 0.025, type: "sine", attack: 0.002 });
        break;
      }
      case "select":
        this.tone({ freq: NOTE.G5, duration: 0.18, gain: 0.07, shimmer: true });
        break;
      case "toggle":
        this.tone({ freq: NOTE.E5, duration: 0.12, gain: 0.06 });
        this.tone({ freq: NOTE.A5, at: 0.06, duration: 0.16, gain: 0.06 });
        break;
      case "launch":
        this.tone({ freq: NOTE.C4, glideTo: NOTE.C6, duration: 0.45, gain: 0.06, type: "triangle" });
        this.tone({ freq: NOTE.G5, at: 0.32, duration: 0.7, gain: 0.1, shimmer: true });
        break;
      case "revise-day0":
        this.tone({ freq: NOTE.C5, duration: 0.7, gain: 0.14, shimmer: true });
        break;
      case "revise-day3":
        this.tone({ freq: NOTE.E5, duration: 0.7, gain: 0.14, shimmer: true });
        break;
      case "revise-weekly":
        this.tone({ freq: NOTE.G5, duration: 0.8, gain: 0.14, shimmer: true });
        break;
      case "solidify":
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) =>
          this.tone({ freq: f, at: i * 0.08, duration: 1.1, gain: 0.11, shimmer: true }),
        );
        break;
      case "revise-monthly":
        [NOTE.A4, NOTE.C5, NOTE.E5].forEach((f) =>
          this.tone({ freq: f, duration: 1.2, gain: 0.07, type: "triangle", attack: 0.03 }),
        );
        this.tone({ freq: NOTE.A5, at: 0.12, duration: 1, gain: 0.08, shimmer: true });
        break;
      case "cadence":
        // Dominant (G major) resolving to tonic (C major).
        [NOTE.G4, NOTE.B4, NOTE.D5].forEach((f) =>
          this.tone({ freq: f, duration: 0.45, gain: 0.07, type: "triangle", attack: 0.02 }),
        );
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f) =>
          this.tone({ freq: f, at: 0.4, duration: 1.6, gain: 0.08, shimmer: true, attack: 0.02 }),
        );
        break;
      case "levelup":
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6].forEach((f, i) =>
          this.tone({ freq: f, at: i * 0.07, duration: 1.3, gain: 0.08, shimmer: true }),
        );
        break;
      case "achievement":
        this.tone({ freq: NOTE.E6, duration: 0.9, gain: 0.08, shimmer: true });
        this.tone({ freq: NOTE.B5, at: 0.1, duration: 1.2, gain: 0.08, shimmer: true });
        break;
      case "error":
        this.tone({ freq: 196, duration: 0.25, gain: 0.08, type: "triangle" });
        this.tone({ freq: 185, at: 0.1, duration: 0.3, gain: 0.07, type: "triangle" });
        break;
    }
  }

  /** Rising pentatonic note for streak / combo step `n` (0-based). */
  combo(n: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const f = PENTATONIC[Math.min(Math.max(n, 0), PENTATONIC.length - 1)];
    this.tone({ freq: f, duration: 0.5, gain: 0.1, shimmer: true });
  }
}

let engine: SoundEngine | null = null;

export function getSoundEngine(): SoundEngine {
  if (!engine) engine = new SoundEngine();
  return engine;
}
