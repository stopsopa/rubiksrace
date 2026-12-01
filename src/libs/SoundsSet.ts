import isObject from "./isObject.ts";

const th = (msg: string) => new Error(`SoundsSet error: ${msg}`);

/**
 * Set of named short sounds.
 *
 * Nothing is downloaded until preload(name) or play(name) is called for the given sound,
 * so the list can be longer than what is really used.
 */
class SoundsSet<N extends string = string> {
  list: Record<N, string>;
  preloaded: Partial<Record<N, HTMLAudioElement>> = {};

  constructor(list: Record<N, string>) {
    if (!isObject(list)) {
      throw th(`list is not an object`);
    }

    if (Object.keys(list).length === 0) {
      throw th(`list should have more than 0 elements`);
    }

    this.list = list;
  }

  /**
   * Downloads the sound in advance, to play it without delay later
   */
  preload(name: N): HTMLAudioElement {
    let audio = this.preloaded[name];

    if (!audio) {
      const url = this.list[name];

      if (typeof url !== "string") {
        throw th(`sound >${name}< is not defined`);
      }

      audio = new Audio(url);

      audio.preload = "auto";

      this.preloaded[name] = audio;
    }

    return audio;
  }

  /**
   * @param volume - 0 (silence) to 1 (full volume of the file)
   * @param pitch - 1 = as recorded, 2 = octave higher, 0.5 = octave lower (higher is also proportionally shorter)
   */
  play(name: N, volume: number = 1, pitch: number = 1) {
    // copy of the element: the same sound can overlap itself (two players tapping at the same time)
    const audio = this.preload(name).cloneNode() as HTMLAudioElement;

    audio.volume = volume;

    // without it the browser changes only the speed and keeps the pitch
    audio.preservesPitch = false;

    audio.playbackRate = pitch;

    // browser can refuse to play (no interaction with the page yet, muted tab...): not a reason to crash
    audio.play().catch(() => {});
  }

  get() {
    return this.list;
  }
}

export default SoundsSet;
