import type { TileStyle } from "../types.ts";

// the wobble which is running on a face right now: a new move cancels it, so they never pile up
const wobbles = new WeakMap<HTMLElement, Animation>();

// random number from min to max
function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

const style: TileStyle = {
  decorate(face) {
    // the outline of the blob: eight radii of the corners (css "border-radius: 1 2 3 4 / 5 6 7 8"),
    // each from 30% to 50% of the tile. Never more than 50%, so two neighbours always fit on one edge
    for (let i = 1; i <= 8; i += 1) {
      face.style.setProperty(`--slime-r${i}`, `${between(30, 50).toFixed(1)}%`);
    }

    // the streak of light is tilted a bit differently on every blob
    face.style.setProperty("--slime-shine", `${between(-34, -18).toFixed(1)}deg`);

    // air bubbles: always one, half of the tiles have a second, smaller one.
    // They sit in the lower part of the blob, away from the highlight and from the edge
    face.style.setProperty("--slime-b1-x", `${between(52, 72).toFixed(1)}%`);
    face.style.setProperty("--slime-b1-y", `${between(56, 74).toFixed(1)}%`);
    face.style.setProperty("--slime-b1-r", `calc(var(--tile-size) * ${between(0.045, 0.07).toFixed(3)})`);

    if (Math.random() < 0.5) {
      face.style.setProperty("--slime-b2-x", `${between(26, 42).toFixed(1)}%`);
      face.style.setProperty("--slime-b2-y", `${between(62, 78).toFixed(1)}%`);
      face.style.setProperty("--slime-b2-r", `calc(var(--tile-size) * ${between(0.025, 0.04).toFixed(3)})`);
    }
  },

  // the jiggle: the blob stretches along the direction of the move, then bounces back
  // with a few smaller and smaller overshoots, like jelly which was pushed
  moved(face, { dx, dy }) {
    // one wobble at a time: the previous one is dropped (the face jumps back to rest and starts again)
    wobbles.get(face)?.cancel();
    wobbles.delete(face);

    if (dx === 0 && dy === 0) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const horizontal = Math.abs(dx) >= Math.abs(dy);

    // 1 = moving right / down, -1 = moving left / up
    const sign = (horizontal ? dx : dy) > 0 ? 1 : -1;

    // one step of the wobble: "along" is the scale along the move, "across" the scale across it,
    // "lean" is how much (degrees) the blob leans back, because its far side is late
    const step = (offset: number, along: number, across: number, lean: number): Keyframe => {
      const scale = horizontal ? `scale(${along}, ${across})` : `scale(${across}, ${along})`;

      const skew = horizontal ? `skewX(${-sign * lean}deg)` : `skewY(${-sign * lean}deg)`;

      return { offset, transform: `${scale} ${skew}` };
    };

    const wobble = face.animate(
      [
        step(0, 1, 1, 0),
        // stretched along the move, thinner across, leaning back
        step(0.2, 1.13, 0.89, 5),
        // squashed when it "hits" the new place, leaning forward
        step(0.45, 0.93, 1.06, -3),
        // smaller and smaller overshoots
        step(0.67, 1.04, 0.97, 1.5),
        step(0.85, 0.985, 1.012, -0.6),
        // exactly as it was
        step(1, 1, 1, 0),
      ],
      { duration: 450, easing: "ease-in-out" },
    );

    wobbles.set(face, wobble);

    // nothing is kept after the end: the face has no transform again
    const forget = () => {
      if (wobbles.get(face) === wobble) {
        wobbles.delete(face);
      }
    };

    wobble.addEventListener("finish", forget);
    wobble.addEventListener("cancel", forget);
  },
};

export default style;
