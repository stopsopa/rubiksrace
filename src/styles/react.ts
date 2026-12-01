/**
 * Small helpers for the reactions of the styles to a move (moved() in index.ts of a style).
 * They take care of the rules every reaction has to follow (see README.md, "Performance rules"):
 *   - nothing happens when the player asked the system for less motion
 *   - a new reaction replaces the one still running on the same element, they never pile up
 *   - the element ends exactly as it was (the animation doesn't "fill")
 * What is animated is up to the style, but it should be only transform and opacity: the two things the browser
 * animates without drawing anything again.
 */

const running = new WeakMap<Element, Animation>();

export function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Plays a short animation on the element (the face, or something inside it).
 *
 * @param duration - ms, keep it under about half a second
 */
export function play(
  element: Element,
  keyframes: Keyframe[],
  duration: number,
  easing: string = "ease-out",
): Animation | undefined {
  if (reducedMotion()) {
    return;
  }

  running.get(element)?.cancel();

  const animation = element.animate(keyframes, { duration, easing });

  running.set(element, animation);

  return animation;
}

/**
 * Returns an element lying over the whole face, for effects drawn above the look of the tile
 * (a streak of light passing through, a flash...). Created on the first call, then reused.
 *
 * Structure:  .face > span.fx (clips to the shape of the face) > i (the thing to animate, invisible at rest)
 * Position of both is set by the game (src/libs/Rubiks.css), the style gives the <i> its look:
 *
 *   .rubiks[data-style="glass"] .fx > i { background-image: linear-gradient(...); }
 *
 * and animates its transform / opacity with play().
 */
export function overlay(face: HTMLElement): HTMLElement {
  let inner = face.querySelector<HTMLElement>(":scope > .fx > i");

  if (!inner) {
    const fx = document.createElement("span");

    fx.className = "fx";

    inner = document.createElement("i");

    fx.appendChild(inner);

    face.appendChild(fx);
  }

  return inner;
}
