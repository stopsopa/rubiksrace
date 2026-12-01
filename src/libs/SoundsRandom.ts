/**
 * Plays random sound from the list.
 *
 * One sound is always prepared in advance (browser downloads it into its own <audio> element),
 * so randomPlay() starts without waiting for the network.
 */
class SoundsRandom {
  list: string[];
  next: HTMLAudioElement;

  constructor(list: string[]) {
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error(`SoundsRandom error: list should be an array with more than 0 elements`);
    }

    this.list = list;

    this.next = this.prepare();
  }

  /**
   * Picks random sound and starts downloading it
   */
  prepare(): HTMLAudioElement {
    const audio = new Audio(this.list[Math.floor(Math.random() * this.list.length)]);

    audio.preload = "auto";

    return audio;
  }

  randomPlay() {
    // browser can refuse to play (no interaction with the page yet, muted tab...): not a reason to crash
    this.next.play().catch(() => {});

    this.next = this.prepare();
  }
}

export default SoundsRandom;
