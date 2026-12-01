/**
 * Soft, short, discreet "tok" generated in the browser (Web Audio API), no file is downloaded.
 * A sine wave falling from 420Hz to 260Hz, which fades out in 70ms.
 *
 * Built for the shortest possible delay between the tap and the sound:
 *   - audio engine is created when the page loads (it takes even 200ms, the first move would be late by that much)
 *     and switched on with the very first touch of the page (anywhere) - browsers don't allow to do it earlier
 *   - samples of the sound are calculated once and kept in memory, playing is only "start this buffer now"
 *   - latencyHint "interactive" asks the browser for the smallest audio buffer it can do
 *
 * To change the character of the sound see render():
 *   lower frequencies - darker, softer (but small speakers of tablets hardly play anything below 200Hz)
 *   longer DURATION   - less "tap", more "boop"
 */
const FREQUENCY_START = 420;
const FREQUENCY_END = 260;
const DURATION = 0.07; // seconds
const ATTACK = 0.004; // seconds of fade in, without it there is an audible click at the start

let ctx: AudioContext | undefined;

let buffer: AudioBuffer | undefined;

let gain: GainNode | undefined;

function render(ctx: AudioContext): AudioBuffer {
  const rate = ctx.sampleRate;

  const length = Math.ceil(DURATION * rate);

  const buffer = ctx.createBuffer(1, length, rate);

  const data = buffer.getChannelData(0);

  let phase = 0;

  for (let i = 0; i < length; i += 1) {
    const t = i / rate;

    const progress = t / DURATION;

    // frequency falls exponentially from start to end
    const frequency = FREQUENCY_START * Math.pow(FREQUENCY_END / FREQUENCY_START, progress);

    phase += (2 * Math.PI * frequency) / rate;

    // quick fade in, then smooth fade out which reaches exactly 0 at the end
    const envelope = Math.min(t / ATTACK, 1) * Math.pow(1 - progress, 3);

    data[i] = Math.sin(phase) * envelope;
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

      buffer = render(ctx);

      gain = ctx.createGain();

      gain.connect(ctx.destination);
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

if (typeof window !== "undefined") {
  create();

  // capture phase: runs before any other handler of the first touch, so the engine is ready when the game asks for the sound
  window.addEventListener("pointerdown", warmUp, { capture: true, passive: true });
  window.addEventListener("keydown", warmUp, { capture: true, passive: true });
}

/**
 * @param volume - 0 (silence) to 1 (full volume)
 * @param pitch - 1 = sound as designed above, 2 = octave higher, 0.5 = octave lower
 *                (higher sound is also proportionally shorter)
 */
export default function softTap(volume: number = 0.15, pitch: number = 1) {
  warmUp();

  if (!ctx || !buffer || !gain) {
    return;
  }

  try {
    gain.gain.value = volume;

    const source = ctx.createBufferSource();

    source.buffer = buffer;

    source.playbackRate.value = pitch;

    source.connect(gain);

    source.start();
  } catch (e) {
    // no sound is not a reason to break the game
  }
}
