/**
 * The samba band and the stadium, as plain samples: no files, no Web Audio.
 * Every function returns one hit or note at the given sample rate, peaking at 1.
 */
const TAU = 2 * Math.PI;
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12); // MIDI note to frequency
const white = () => Math.random() * 2 - 1;

/** Fills `seconds` with `wave(t)`, fades out the last 8 ms (no click) and brings the peak to 1. */
function make(rate: number, seconds: number, wave: (t: number, i: number, out: Float32Array) => number) {
  const out = new Float32Array(Math.ceil(rate * seconds));
  for (let i = 0; i < out.length; i++) out[i] = wave(i / rate, i, out);
  const fade = Math.floor(rate * 0.008);
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] *= Math.min(1, (out.length - 1 - i) / fade);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak) for (let i = 0; i < out.length; i++) out[i] /= peak;
  return out;
}

/** White noise without the lows. */
function brightNoise(rate: number, cutoff: number) {
  const k = Math.exp((-TAU * cutoff) / rate);
  let low = 0;
  return () => {
    const x = white();
    low = x + (low - x) * k;
    return x - low;
  };
}

/** A resonance around `freq`: what turns noise into a voice. */
function resonator(rate: number, width: number) {
  const r = Math.exp((-Math.PI * width) / rate);
  let a = 0;
  let b = 0;
  return (x: number, freq: number) => {
    const y = x * (1 - r) + 2 * r * Math.cos((TAU * freq) / rate) * a - r * r * b;
    b = a;
    a = y;
    return y;
  };
}

/** The big bass drum. Pushed a little into distortion, so that phone speakers have overtones to play. */
export function surdo(rate: number, freq: number) {
  let phase = 0;
  return make(rate, 0.6, (t) => {
    phase += (TAU * freq * (1 + 0.7 * Math.exp(-t * 38))) / rate;
    const skin = Math.sin(phase) * Math.exp(-t * 6.5) + 0.35 * Math.sin(phase * 1.59) * Math.exp(-t * 18);
    return Math.tanh(1.8 * skin) + 0.25 * white() * Math.exp(-t * 160);
  });
}

/** Snare drum. */
export function caixa(rate: number) {
  const wires = brightNoise(rate, 1800);
  return make(rate, 0.14, (t) => wires() * Math.exp(-t * 34) + 0.5 * Math.sin(TAU * 215 * t) * Math.exp(-t * 45));
}

/** The small high frame drum, hit with a plastic stick. */
export function tamborim(rate: number) {
  const stick = brightNoise(rate, 2500);
  return make(rate, 0.12, (t) => {
    const skin = Math.sin(TAU * 820 * t) + 0.6 * Math.sin(TAU * 1310 * t) + 0.4 * Math.sin(TAU * 1980 * t);
    return skin * Math.exp(-t * 55) + 0.9 * stick() * Math.exp(-t * 190);
  });
}

/** Shaker. */
export function ganza(rate: number) {
  const beads = brightNoise(rate, 6500);
  return make(rate, 0.075, (t) => beads() * Math.min(1, t / 0.014) * Math.exp(-t * 48));
}

/** The leader's drum: calls and rolls. */
export function repinique(rate: number) {
  let phase = 0;
  return make(rate, 0.2, (t) => {
    phase += (TAU * 290 * (1 + 0.35 * Math.exp(-t * 60))) / rate;
    return Math.sin(phase) * Math.exp(-t * 22) + 0.4 * Math.sin(phase * 1.6) * Math.exp(-t * 40) + 0.4 * white() * Math.exp(-t * 170);
  });
}

/** One of the two cowbells. */
export function agogo(rate: number, freq: number) {
  const partials = [
    [1, 1, 11],
    [2.71, 0.5, 18],
    [4.15, 0.28, 30],
    [5.4, 0.18, 45],
  ];
  return make(rate, 0.4, (t) => partials.reduce((sum, [ratio, level, decay]) => sum + level * Math.sin(TAU * freq * ratio * t) * Math.exp(-t * decay), 0));
}

/** The laughing friction drum: a squeak that slides between two pitches. */
export function cuica(rate: number, from: number, to: number, seconds: number) {
  let phase = 0;
  return make(rate, seconds, (t) => {
    const p = t / seconds;
    phase += (TAU * from * (to / from) ** (p * p * (3 - 2 * p)) * (1 + 0.008 * white())) / rate;
    const rub = Math.sin(phase) + 0.55 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase) + 0.12 * Math.sin(4 * phase);
    return Math.tanh(rub) * Math.min(1, t / 0.018) * Math.min(1, (1 - p) / 0.35);
  });
}

/** A plucked string (Karplus-Strong). `soft` 0 is a bright pick, 1 a thumb. */
export function pluck(rate: number, note: number, seconds: number, soft: number) {
  const period = rate / hz(note) - 0.5; // the averaging below adds half a sample
  const keep = 0.001 ** (1 / (hz(note) * (soft ? 2.2 : 0.9))); // rings this many seconds
  let smooth = 0;
  let last = 0;
  return make(rate, seconds, (t, i, out) => {
    smooth += (white() - smooth) * (1 - 0.88 * soft - 0.2);
    let x = i < period ? smooth : 0;
    const back = i - period;
    if (back >= 0) {
      const j = Math.floor(back);
      const v = out[j] + (out[j + 1] - out[j]) * (back - j);
      x += keep * 0.5 * (v + last);
      last = v;
    }
    return x;
  });
}

/** Someone whistling the tune: it slides into the note, then trembles a little. */
export function whistling(rate: number, note: number, seconds: number) {
  const breath = brightNoise(rate, 1500);
  let phase = 0;
  return make(rate, seconds, (t) => {
    const tremble = 0.005 * Math.sin(TAU * 5.4 * t) * Math.min(1, t / 0.25);
    phase += (TAU * hz(note) * (1 - 0.035 * Math.exp(-t * 55) + tremble)) / rate;
    const level = Math.min(1, t / 0.03) * Math.min(1, (seconds - t) / 0.07);
    return level * (Math.sin(phase) + 0.07 * Math.sin(2 * phase) + 0.05 * breath());
  });
}

/** The referee's whistle: two close high notes, chopped up by the pea inside. */
export function referee(rate: number, seconds: number) {
  const breath = brightNoise(rate, 2000);
  let phase = 0;
  return make(rate, seconds, (t) => {
    const pea = Math.sin(TAU * 41 * t);
    phase += (TAU * (2700 + 70 * pea) * (1 - 0.12 * Math.exp(-t * 90))) / rate;
    const level = Math.min(1, t / 0.015) * Math.min(1, (seconds - t) / 0.05);
    return level * (0.72 + 0.28 * pea) * (Math.sin(phase) + 0.6 * Math.sin(phase * 1.07) + 0.12 * breath());
  });
}

/** A stand full of people. `vowel` slides from 1 to its value: up is a cheer, down a disappointed "ooh". */
export function crowd(rate: number, seconds: number, vowel: number, attack: number) {
  const throat = [resonator(rate, 220), resonator(rate, 260), resonator(rate, 500)];
  let swell = 0;
  return make(rate, seconds, (t) => {
    const p = t / seconds;
    const shift = vowel ** p;
    swell += (white() - swell) * 0.0008; // thousands of voices are never even
    const x = white();
    const voices = throat[0](x, 560 * shift) + 0.8 * throat[1](x, 1050 * shift) + 0.35 * throat[2](x, 2500 * shift);
    return voices * (1 + 8 * swell) * Math.min(1, t / attack) * (1 - p) ** 1.4;
  });
}

/** A boot against leather. */
export function boot(rate: number) {
  let phase = 0;
  const slap = brightNoise(rate, 900);
  return make(rate, 0.16, (t) => {
    phase += (TAU * (62 + 120 * Math.exp(-t * 45))) / rate;
    return Math.tanh(2 * Math.sin(phase) * Math.exp(-t * 24)) + 0.5 * slap() * Math.exp(-t * 130);
  });
}

/** The room around the band: noise that dies away. */
export const echo = (rate: number) => make(rate, 0.7, (t) => white() * Math.exp(-t * 9));
