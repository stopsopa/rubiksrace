import type { TileStyle } from "../types.ts";

const style: TileStyle = {
  decorate(face) {
    // every tile has its circuit path in a slightly different place (the solder point, percent of the tile):
    // somewhere in the bottom left part, away from the cut corners and from the middle of the glow
    face.style.setProperty("--circuit-x", `${(24 + Math.random() * 22).toFixed(1)}%`);
    face.style.setProperty("--circuit-y", `${(72 + Math.random() * 12).toFixed(1)}%`);
  },

  moved(face, { dx, dy }) {
    // people who asked the system for less motion get no flicker
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // "glitch": for a moment the picture of the tile jumps sideways and blinks, like a screen losing signal.
    // The jump is across the direction of the move (tile going left/right shakes a bit up/down and the other way round),
    // a few percent of the tile. Only transform and opacity change, and it ends by itself after 170ms.
    const horizontal = dx !== 0 && dy === 0;

    const shift = (percent: number) => (horizontal ? `translate(0, ${percent}%)` : `translate(${percent}%, 0)`);

    face.animate(
      [
        { opacity: 1, transform: shift(0) },
        { opacity: 0.55, transform: shift(-5) },
        { opacity: 1, transform: shift(4) },
        { opacity: 0.7, transform: shift(-2) },
        { opacity: 1, transform: shift(0) },
      ],
      // steps: the picture jumps from one place to the next without sliding between them, that is what makes it a glitch
      { duration: 170, easing: "steps(4, jump-none)" },
    );
  },
};

export default style;
