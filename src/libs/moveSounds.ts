/**
 * Sets of sounds for the move of a tile. Each player picks own set in the menu of the game (tab "Settings").
 *
 * To add a new one just add an entry to the list below, it will show up in the menu:
 *   synth - sound generated in the browser, see tapSynth.ts for the meaning of the values
 *   url   - recorded sound (downloaded only when somebody picks it)
 *   none of them - silence
 */
import tapSynth, { prepare, type TapPreset } from "./tapSynth.ts";

import SoundsSet from "./SoundsSet.ts";

type MoveSound = {
  // name shown in the menu
  label: string;
  synth?: TapPreset;
  url?: string;
};

export const moveSounds = {
  // first on the list: the way to turn the sound off
  none: { label: "No sound" },
  soft: { label: "Soft", synth: { wave: "sine", from: 420, to: 260, duration: 0.07 } },
  wood: { label: "Wood", synth: { wave: "triangle", from: 900, to: 320, duration: 0.045, gain: 0.8 } },
  bubble: { label: "Bubble", synth: { wave: "sine", from: 320, to: 760, duration: 0.09 } },
  tick: { label: "Tick", synth: { wave: "triangle", from: 1500, to: 1100, duration: 0.02, gain: 0.6 } },
  deep: { label: "Deep", synth: { wave: "sine", from: 240, to: 150, duration: 0.1, gain: 1.4 } },
  robot: { label: "Robot", synth: { wave: "square", from: 520, to: 390, duration: 0.05, gain: 0.35 } },
  pop: { label: "Pop (recorded)", url: "https://stopsopa.github.io/sounds/click/QKTA234-pop.mp3" },
  arcade: {
    label: "Arcade (recorded)",
    url: "https://stopsopa.github.io/sounds/click/506288-SBsfi2-Simple_Arcade_Select_002.mp3",
  },
} satisfies Record<string, MoveSound>;

export type MoveSoundName = keyof typeof moveSounds;

export const DEFAULT_MOVE_SOUND: MoveSoundName = "soft";

const list: Record<MoveSoundName, MoveSound> = moveSounds;

const recorded = new SoundsSet<string>(
  Object.fromEntries(
    Object.entries(list)
      .filter(([, sound]) => typeof sound.url === "string")
      .map(([name, sound]) => [name, sound.url as string]),
  ),
);

export function isMoveSoundName(name: unknown): name is MoveSoundName {
  return typeof name === "string" && Object.hasOwn(moveSounds, name);
}

/**
 * Gets the sound ready (downloads the file or calculates the samples), to play it without delay later
 */
export function prepareMoveSound(name: MoveSoundName) {
  const sound = list[name];

  if (sound.synth) {
    prepare(sound.synth);
  } else if (sound.url) {
    recorded.preload(name);
  }
}

/**
 * @param volume - 0 (silence) to 1 (full volume)
 * @param pitch - 1 = original sound, higher number = higher sound
 */
export function playMoveSound(name: MoveSoundName, volume: number, pitch: number = 1) {
  const sound = list[name];

  if (sound.synth) {
    tapSynth(sound.synth, volume, pitch);
  } else if (sound.url) {
    recorded.play(name, volume, pitch);
  }
}
