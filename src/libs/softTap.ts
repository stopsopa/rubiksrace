let ctx: AudioContext | undefined;

/**
 * Soft, short, discreet "tok" generated in the browser (Web Audio API), no file is downloaded.
 * A sine wave quickly falling from 420Hz to 260Hz, which fades out in 70ms.
 *
 * To change the character of the sound:
 *   lower frequencies - darker, softer (but small speakers of tablets hardly play anything below 200Hz)
 *   longer time       - less "tap", more "boop"
 *
 * @param volume - 0 (silence) to 1 (full volume)
 */
export default function softTap(volume: number = 0.15) {
  try {
    if (!ctx) {
      ctx = new AudioContext();
    }

    // browsers start the context suspended until the user touches the page, we are called from a tap, so it is allowed now
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const now = ctx.currentTime;

    const oscillator = ctx.createOscillator();

    const gain = ctx.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(420, now);
    oscillator.frequency.exponentialRampToValueAtTime(260, now + 0.06);

    // 5ms fade in (no click at the start), then fade out
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0001), now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.08);
  } catch (e) {
    // no sound is not a reason to break the game
  }
}
