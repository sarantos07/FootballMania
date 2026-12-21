/**
 * Game sound, all synthesized (no files): a samba band, written for this site,
 * and the sounds of a stadium. Off by default. The AudioContext is made only once
 * sound is on and a game is being played, so always after a tap or a click.
 */
import * as band from "./instruments";

const KEY = "fm-sound";

interface Audio {
  ctx: AudioContext;
  master: GainNode;
  room: AudioNode; // send a little here for echo
  samples: Map<string, AudioBuffer>;
}

let on: boolean | null = null; // null = not read from localStorage yet
let playing = false; // a game is on screen
let audio: Audio | null = null;
let stopMusic: (() => void) | null = null;
const listeners = new Set<() => void>();

export function soundOn(): boolean {
  if (on === null) {
    try {
      on = localStorage.getItem(KEY) === "1";
    } catch {
      on = false;
    }
  }
  return on;
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function toggleSound() {
  on = !soundOn();
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // storage blocked: the choice lasts until the page is reloaded
  }
  if (audio) audio.master.gain.value = on ? 1 : 0; // also cuts an effect that is still sounding
  if (on) startMusic();
  else stopMusic?.();
  listeners.forEach((l) => l());
}

/** Kick-off: the whistle and the music. */
export function startGame() {
  playing = true;
  play("whistle");
  startMusic();
}

/** The game ended or left the screen: no music, and late effects stay silent. */
export function stopGame() {
  playing = false;
  stopMusic?.();
}

function toBuffer(ctx: AudioContext, samples: Float32Array<ArrayBuffer>) {
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.copyToChannel(samples, 0);
  return buffer;
}

function getAudio() {
  if (!soundOn() || !playing || typeof AudioContext === "undefined") return null;
  if (!audio) {
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      // Catches the peaks when a goal, the crowd and the drums land together.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      master.connect(limiter).connect(ctx.destination);
      const room = ctx.createConvolver();
      room.buffer = toBuffer(ctx, band.echo(ctx.sampleRate));
      room.connect(master);
      audio = { ctx, master, room, samples: new Map() };
      // Another tab or a locked phone: silence until the player is back.
      document.addEventListener("visibilitychange", () => {
        (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
      });
    } catch {
      return null; // no audio device: the game plays on in silence
    }
  }
  if (audio.ctx.state === "suspended" && !document.hidden) audio.ctx.resume().catch(() => {});
  return audio;
}

/** Plays one sample; it is made the first time it is needed, then kept. */
function hit(a: Audio, out: AudioNode, at: number, volume: number, pan: number, name: string, make: (rate: number) => Float32Array<ArrayBuffer>) {
  let buffer = a.samples.get(name);
  if (!buffer) a.samples.set(name, (buffer = toBuffer(a.ctx, make(a.ctx.sampleRate))));
  const src = a.ctx.createBufferSource();
  src.buffer = buffer;
  const gain = a.ctx.createGain();
  gain.gain.value = volume;
  const side = a.ctx.createStereoPanner();
  side.pan.value = pan;
  src.connect(gain).connect(side).connect(out);
  src.start(at);
}

const BELLS = { h: 1046, l: 784 };
const bell = (a: Audio, out: AudioNode, at: number, volume: number, which: keyof typeof BELLS) =>
  hit(a, out, at, volume, 0.35, `agogo ${which}`, (r) => band.agogo(r, BELLS[which]));
const repinique = (a: Audio, out: AudioNode, at: number, volume: number) => hit(a, out, at, volume, -0.3, "repinique", band.repinique);
const blow = (a: Audio, at: number, dur: number) => hit(a, a.master, at, 0.16, 0, `referee ${dur}`, (r) => band.referee(r, dur));

const EFFECTS = {
  whistle: (a: Audio, at: number) => blow(a, at, 0.45),
  end: (a: Audio, at: number) => {
    blow(a, at, 0.18);
    blow(a, at + 0.28, 0.18);
    blow(a, at + 0.56, 0.75);
  },
  kick: (a: Audio, at: number) => hit(a, a.master, at, 0.55, 0, "boot", band.boot),
  // The stand erupts and the drums roll.
  goal: (a: Audio, at: number) => {
    hit(a, a.master, at, 0.7, 0, "cheer", (r) => band.crowd(r, 2.8, 1.25, 0.12));
    for (let i = 0; i < 8; i++) repinique(a, a.master, at + 0.1 + i * 0.075, 0.14 + i * 0.025);
    bell(a, a.master, at + 0.7, 0.16, "l");
    bell(a, a.master, at + 0.85, 0.2, "h");
  },
  miss: (a: Audio, at: number) => hit(a, a.master, at, 0.45, 0, "ooh", (r) => band.crowd(r, 1.3, 0.55, 0.08)),
  right: (a: Audio, at: number) => {
    bell(a, a.master, at, 0.22, "l");
    bell(a, a.master, at + 0.11, 0.26, "h");
  },
  wrong: (a: Audio, at: number) => hit(a, a.master, at, 0.26, 0, "groan", (r) => band.cuica(r, 520, 210, 0.5)),
};

export function play(effect: keyof typeof EFFECTS) {
  const a = getAudio();
  if (a) EFFECTS[effect](a, a.ctx.currentTime + 0.01);
}

// The music: 20 bars of sixteenths. Tune (8 bars), second part (8), drums alone (4). Numbers are MIDI notes, 0 is a rest.
const STEP = 60 / 114 / 4; // seconds per sixteenth, 114 bpm
const SWING = [0, -0.03, -0.12, -0.14]; // samba pulls the last sixteenths of each beat forward (in steps)
const MELODY = [
  [79, 0, 0, 76, 0, 79, 0, 0, 81, 0, 79, 0, 76, 0, 0, 0],
  [0, 0, 76, 0, 0, 76, 0, 79, 0, 0, 76, 0, 73, 0, 0, 0],
  [77, 0, 0, 74, 0, 77, 0, 0, 81, 0, 77, 0, 74, 0, 0, 0],
  [0, 0, 74, 0, 0, 77, 0, 76, 0, 0, 74, 0, 71, 0, 0, 0],
  [79, 0, 0, 76, 0, 79, 0, 0, 83, 0, 81, 0, 79, 0, 0, 0],
  [0, 0, 81, 0, 0, 79, 0, 76, 0, 0, 73, 0, 76, 0, 0, 0],
  [77, 0, 76, 0, 74, 0, 0, 77, 0, 0, 74, 0, 71, 0, 74, 0],
  [72, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 67, 0, 71, 0],
  [72, 0, 0, 0, 0, 77, 0, 0, 81, 0, 0, 0, 84, 0, 0, 0],
  [0, 0, 84, 0, 80, 0, 0, 77, 0, 0, 0, 0, 74, 0, 77, 0],
  [79, 0, 0, 0, 0, 76, 0, 0, 79, 0, 0, 0, 83, 0, 0, 0],
  [0, 0, 81, 0, 79, 0, 0, 76, 0, 0, 0, 0, 73, 0, 76, 0],
  [77, 0, 0, 77, 0, 0, 76, 0, 74, 0, 0, 0, 77, 0, 81, 0],
  [79, 0, 0, 79, 0, 0, 77, 0, 74, 0, 0, 0, 71, 0, 74, 0],
  [76, 0, 0, 72, 0, 0, 76, 0, 79, 0, 0, 76, 0, 0, 84, 0],
].flat();
/** The bass note, then the four strings of the cavaquinho. */
const CHORDS = {
  C: [48, 64, 67, 72, 76],
  "C#dim": [49, 64, 70, 73, 76],
  Dm: [50, 65, 69, 72, 77],
  G7: [43, 65, 67, 71, 74],
  Em: [52, 64, 67, 71, 74],
  A7: [45, 64, 69, 73, 79],
  F: [53, 65, 69, 72, 77],
  Fm: [53, 65, 68, 72, 77],
};
/** Two to a bar. */
const HARMONY = (
  "C C C#dim C#dim Dm Dm G7 G7 Em Em A7 A7 Dm G7 C G7 " + "F F Fm Fm Em Em A7 A7 Dm Dm G7 G7 C A7 Dm G7"
).split(" ") as Array<keyof typeof CHORDS>;
const DRUMS_ALONE = 16; // from this bar
const BARS = 20;
const STRUM = "x.xx.x.xx.x.xx.x";
const TAMBORIM = "x.x.xx.x.x.xx.x.";
const AGOGO = "h.hl.l.h.h.ll.l.";
const SNARE = "x..xx..xx..xx..x"; // the accents: it plays every sixteenth
const CALL = "x..x..x...x.xxxx"; // the last bar: everyone stops for the leader's drum

function musicStep(a: Audio, out: AudioNode, step: number, start: number) {
  const s = step % 16;
  const bar = Math.floor(step / 16);
  const at = start + SWING[s % 4] * STEP;
  const human = () => 0.88 + Math.random() * 0.24; // nobody hits twice the same
  if (bar === BARS - 1) {
    if (CALL[s] === "x") repinique(a, out, at, 0.5 * human());
    if (s === 0) hit(a, out, at, 0.9, 0, "surdo low", (r) => band.surdo(r, 68));
    return;
  }
  const drumsAlone = bar >= DRUMS_ALONE;

  // Surdos answer each other: the high one on the first beat, the low one, louder, on the second.
  if (s % 8 === 0) hit(a, out, at, 0.5 * human(), 0, "surdo high", (r) => band.surdo(r, 92));
  if (s % 8 === 4) hit(a, out, at, 0.9 * human(), 0, "surdo low", (r) => band.surdo(r, 68));
  if (bar % 2 && (s === 11 || s === 14)) hit(a, out, at, 0.4 * human(), 0, "surdo cut", (r) => band.surdo(r, 112));
  hit(a, out, at, (SNARE[s] === "x" ? 0.17 : 0.06) * human(), -0.15, "caixa", band.caixa);
  hit(a, out, at, (s % 4 === 0 || s % 4 === 3 ? 0.11 : 0.06) * human(), 0.5, "ganza", band.ganza);
  if (TAMBORIM[s] === "x") hit(a, out, at, 0.17 * human(), -0.5, "tamborim", band.tamborim);
  if (AGOGO[s] !== "." && (drumsAlone || bar >= 8)) bell(a, out, at, (drumsAlone ? 0.16 : 0.08) * human(), AGOGO[s] as "h" | "l");
  // The cuica laughs in the gaps of the tune.
  if (drumsAlone ? s % 8 === 2 : bar % 4 === 3 && s === 14) hit(a, out, at, 0.17, 0.3, "cuica up", (r) => band.cuica(r, 330, 640, 0.2));
  if (drumsAlone && (s === 5 || s === 7 || s === 13)) hit(a, out, at, 0.15, 0.3, "cuica down", (r) => band.cuica(r, 600, 350, 0.17));
  if (drumsAlone) return;

  const [root, ...strings] = CHORDS[HARMONY[Math.floor(step / 8)]];
  // Bass: the root, then the fifth pushed a sixteenth ahead of the beat.
  const bass = s % 8 === 0 ? root : s % 8 === 3 || s % 8 === 4 ? root + 7 - (root > 48 ? 12 : 0) : 0;
  if (bass) hit(a, out, at, s % 8 === 3 ? 0.3 : 0.5, 0, `bass ${bass}`, (r) => band.pluck(r, bass, 0.45, 1));
  if (STRUM[s] === "x") {
    const order = s % 2 ? [...strings].reverse() : strings; // down, up
    const volume = (s % 4 === 3 || s === 0 ? 0.13 : 0.08) * human();
    order.forEach((n, i) => hit(a, out, at + i * 0.007, volume, 0.25, `cavaquinho ${n}`, (r) => band.pluck(r, n, 0.3, 0)));
  }
  const note = MELODY[step];
  if (note) {
    let steps = 1;
    while (steps < 6 && !MELODY[step + steps]) steps++;
    hit(a, out, at, 0.2, -0.1, `whistling ${note} ${steps}`, (r) => band.whistling(r, note + 12, steps * STEP * 0.95));
  }
}

function startMusic() {
  if (stopMusic) return;
  const a = getAudio();
  if (!a) return;
  const bus = a.ctx.createGain();
  bus.gain.value = 0.42; // under the effects
  bus.connect(a.master);
  const wet = a.ctx.createGain();
  wet.gain.value = 0.05;
  bus.connect(wet).connect(a.room);
  let step = 0;
  let next = a.ctx.currentTime + 0.6; // after the whistle
  // Schedule slightly ahead on the audio clock: a plain timer alone would stutter.
  const schedule = () => {
    if (next < a.ctx.currentTime) next = a.ctx.currentTime + 0.05; // the page was frozen for a moment
    while (next < a.ctx.currentTime + 0.25) {
      musicStep(a, bus, step, next);
      step = (step + 1) % (BARS * 16);
      next += STEP;
    }
  };
  const timer = setInterval(schedule, 80);
  stopMusic = () => {
    clearInterval(timer);
    bus.gain.setTargetAtTime(0, a.ctx.currentTime, 0.04); // a short fade: a hard cut clicks
    setTimeout(() => {
      bus.disconnect();
      wet.disconnect();
    }, 300);
    stopMusic = null;
  };
}
