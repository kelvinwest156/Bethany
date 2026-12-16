// Lightweight Web Audio API sound synthesizer — zero external audio files needed!

const MUTE_KEY = 'bethany_games_muted';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (isSoundMuted()) return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(MUTE_KEY) === '1';
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.12,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const gameSound = {
  tap() {
    playTone(520, 0.055, 'triangle', 0.07);
  },
  pinDrop() {
    playTone(340, 0.08, 'sine', 0.11);
    playTone(680, 0.09, 'sine', 0.09, 0.045);
  },
  correct() {
    playTone(523.25, 0.14, 'triangle', 0.12, 0);
    playTone(659.25, 0.16, 'triangle', 0.12, 0.07);
    playTone(783.99, 0.24, 'triangle', 0.13, 0.14);
  },
  wrong() {
    playTone(210, 0.16, 'sawtooth', 0.07, 0);
    playTone(165, 0.22, 'sawtooth', 0.06, 0.1);
  },
  shofar() {
    // Warm horn-like fifth interval when a Jericho brick cracks
    playTone(233.08, 0.24, 'sawtooth', 0.065, 0);
    playTone(349.23, 0.3, 'triangle', 0.09, 0.09);
  },
  tick() {
    playTone(880, 0.035, 'sine', 0.05);
  },
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => playTone(n, 0.28, 'triangle', 0.12, i * 0.09));
  },
};
