// Tiny synthesized UI sound kit (Web Audio). No audio files to download.
export type SoundName =
  | "click" | "tick" | "pop" | "add" | "remove" | "toggle" | "whoosh"
  | "success" | "error" | "newOrder" | "bell" | "delivery" | "win" | "lose" | "spinTick";

const KEY = "pastapos:muted";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = typeof window !== "undefined" && localStorage.getItem(KEY) === "1";
const listeners = new Set<() => void>();
const last: Partial<Record<SoundName, number>> = {};

export const isMuted = () => muted;
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {}
  listeners.forEach((l) => l());
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
/** Call from a user gesture so later sounds are allowed to play. */
export const unlock = () => { ac(); };

type Tone = { f: number; f2?: number; t?: number; d?: number; type?: OscillatorType; g?: number };
function tone(c: AudioContext, t0: number, { f, f2, t = 0, d = 0.1, type = "sine", g = 0.2 }: Tone) {
  const o = c.createOscillator(), e = c.createGain(), s = t0 + t;
  o.type = type;
  o.frequency.setValueAtTime(f, s);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  e.gain.setValueAtTime(0.0001, s);
  e.gain.exponentialRampToValueAtTime(g, s + 0.008);
  e.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(e).connect(master!);
  o.start(s);
  o.stop(s + d + 0.05);
}
function bell(c: AudioContext, t0: number, f: number, t = 0, d = 1.1, g = 0.18) {
  [[1, 1], [2.76, 0.5], [5.4, 0.25]].forEach(([m, k]) => tone(c, t0, { f: f * m, t, d: d / m ** 0.3, g: g * k }));
}
function whoosh(c: AudioContext, t0: number, d = 0.28) {
  const len = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain();
  src.buffer = buf;
  f.type = "bandpass";
  f.frequency.setValueAtTime(300, t0);
  f.frequency.exponentialRampToValueAtTime(3200, t0 + d);
  e.gain.setValueAtTime(0.28, t0);
  e.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  src.connect(f).connect(e).connect(master!);
  src.start(t0);
}

export function play(name: SoundName) {
  if (muted) return;
  const c = ac();
  if (!c || c.state !== "running") return;
  const now = performance.now();
  if (now - (last[name] ?? 0) < 35) return;
  last[name] = now;
  const t = c.currentTime;

  switch (name) {
    case "click": tone(c, t, { f: 900, f2: 560, d: 0.05, type: "square", g: 0.05 }); break;
    case "tick": tone(c, t, { f: 1200, f2: 900, d: 0.03, type: "triangle", g: 0.08 }); break;
    case "pop": tone(c, t, { f: 420, f2: 760, d: 0.09, g: 0.18 }); break;
    case "add":
      tone(c, t, { f: 520, f2: 880, d: 0.1, g: 0.2 });
      tone(c, t, { f: 1040, t: 0.07, d: 0.12, type: "triangle", g: 0.12 });
      break;
    case "remove": tone(c, t, { f: 440, f2: 200, d: 0.12, type: "triangle", g: 0.16 }); break;
    case "toggle":
      tone(c, t, { f: 700, d: 0.04, type: "square", g: 0.05 });
      tone(c, t, { f: 1000, t: 0.05, d: 0.05, type: "square", g: 0.05 });
      break;
    case "whoosh": whoosh(c, t); break;
    case "success":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, t, { f, t: i * 0.085, d: 0.28, type: "triangle", g: 0.2 }));
      break;
    case "error":
      tone(c, t, { f: 190, f2: 150, d: 0.16, type: "sawtooth", g: 0.12 });
      tone(c, t, { f: 170, f2: 120, t: 0.2, d: 0.22, type: "sawtooth", g: 0.12 });
      break;
    case "newOrder":
      bell(c, t, 987.77, 0, 0.9, 0.16);
      bell(c, t, 739.99, 0.22, 1.1, 0.16);
      break;
    case "bell":
      bell(c, t, 880, 0, 1.4, 0.2);
      bell(c, t, 880, 0.45, 1.2, 0.14);
      break;
    case "delivery": // two horn beeps, then an arrival ding
      tone(c, t, { f: 520, d: 0.13, type: "square", g: 0.07 });
      tone(c, t, { f: 520, t: 0.2, d: 0.13, type: "square", g: 0.07 });
      bell(c, t, 1318.5, 0.5, 1, 0.16);
      break;
    case "win":
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(c, t, { f, t: i * 0.09, d: 0.32, type: "triangle", g: 0.2 }));
      bell(c, t, 1567.98, 0.5, 1, 0.12);
      break;
    case "lose":
      [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(c, t, { f, t: i * 0.14, d: 0.24, type: "triangle", g: 0.16 }));
      break;
    case "spinTick": tone(c, t, { f: 1500, f2: 1100, d: 0.025, type: "square", g: 0.05 }); break;
  }
}

/** Reads a message aloud (kitchen call-outs). Respects the sound mute switch. */
export function speak(text: string) {
  if (muted || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  u.pitch = 1;
  window.speechSynthesis.speak(u);
}
