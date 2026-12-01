/**
 * Short sounds generated in the browser (Web Audio API), no file is downloaded.
 * Each sound is a wave quickly changing its frequency, which fades out in a few dozen of milliseconds.
 *
 * Built for the shortest possible delay between the tap and the sound:
 *   - audio engine is created when the page loads (it takes even 200ms, the first move would be late by that much)
 *     and switched on with the very first touch of the page (anywhere) - browsers don't allow to do it earlier
 *   - samples of each sound are calculated once and kept in memory, playing is only "start this buffer now"
 *   - latencyHint "interactive" asks the browser for the smallest audio buffer it can do
 */
export type TapPreset = {
  // shape of the wave: sine - soft and round, triangle - brighter, more "wooden", square - sharp, "electronic"
  wave: "sine" | "triangle" | "square";
  // frequency in Hz at the start and at the end of the sound
  // lower - darker, softer (but small speakers of tablets hardly play anything below 200Hz)
  // from > to is a "tok", from < to is a "bloop"
  from: number;
  to: number;
  // seconds: shorter - more "tap", longer - more "boop"
  duration: number;
  // default 1: correction of loudness of this sound against the others
  gain?: number;
};

const ATTACK = 0.004; // seconds of fade in, without it there is an audible click at the start

let ctx: AudioContext | undefined;

let output: GainNode | undefined;

const buffers = new Map<TapPreset, AudioBuffer>();

const waves: Record<TapPreset["wave"], (phase: number) => number> = {
  sine: (phase) => Math.sin(phase),
  triangle: (phase) => (2 / Math.PI) * Math.asin(Math.sin(phase)),
  // rounded square, the real one is too harsh
  square: (phase) => Math.tanh(3 * Math.sin(phase)),
};

function render(ctx: AudioContext, preset: TapPreset): AudioBuffer {
  const rate = ctx.sampleRate;

  const length = Math.ceil(preset.duration * rate);

  const buffer = ctx.createBuffer(1, length, rate);

  const data = buffer.getChannelData(0);

  const wave = waves[preset.wave];

  const gain = preset.gain ?? 1;

  let phase = 0;

  for (let i = 0; i < length; i += 1) {
    const t = i / rate;

    const progress = t / preset.duration;

    // frequency changes exponentially from start to end
    const frequency = preset.from * Math.pow(preset.to / preset.from, progress);

    phase += (2 * Math.PI * frequency) / rate;

    // quick fade in, then smooth fade out which reaches exactly 0 at the end
    const envelope = Math.min(t / ATTACK, 1) * Math.pow(1 - progress, 3);

    data[i] = wave(phase) * envelope * gain;
  }

  return buffer;
}

/**
 * Creates the audio engine (silent and paused until warmUp()). Safe to call many times.
 */
function create() {
  try {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: "interactive" });

      output = ctx.createGain();

      output.connect(ctx.destination);
    }
  } catch (e) {
    // no sound is not a reason to break the game
  }
}

/**
 * Switches the audio engine on. Safe to call many times.
 * Browsers allow it only as a reaction to a touch / click / key.
 */
export function warmUp() {
  create();

  try {
    // also after the browser suspended it (tab in the background, screen locked)
    if (ctx && ctx.state !== "running") {
      ctx.resume();
    }
  } catch (e) {
    // no sound is not a reason to break the game
  }
}

/**
 * Calculates samples of the sound in advance, so the first play() of it doesn't have to
 */
export function prepare(preset: TapPreset): AudioBuffer | undefined {
  create();

  if (!ctx) {
    return;
  }

  let buffer = buffers.get(preset);

  if (!buffer) {
    buffer = render(ctx, preset);

    buffers.set(preset, buffer);
  }

  return buffer;
}

if (typeof window !== "undefined") {
  create();

  // capture phase: runs before any other handler of the first touch, so the engine is ready when the game asks for the sound
  window.addEventListener("pointerdown", warmUp, { capture: true, passive: true });
  window.addEventListener("keydown", warmUp, { capture: true, passive: true });
}

/**
 * @param volume - 0 (silence) to 1 (full volume)
 * @param pitch - 1 = sound as defined in the preset, 2 = octave higher, 0.5 = octave lower
 *                (higher sound is also proportionally shorter)
 */
export default function tapSynth(preset: TapPreset, volume: number = 0.15, pitch: number = 1) {
  warmUp();

  try {
    const buffer = prepare(preset);

    if (!ctx || !output || !buffer) {
      return;
    }

    // own gain for each sound: two players can have different volume at the same moment
    const gain = ctx.createGain();

    gain.gain.value = volume;

    gain.connect(output);

    const source = ctx.createBufferSource();

    source.buffer = buffer;

    source.playbackRate.value = pitch;

    source.connect(gain);

    source.start();
  } catch (e) {
    // no sound is not a reason to break the game
  }
}
