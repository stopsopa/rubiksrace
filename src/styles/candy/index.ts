import type { TileStyle } from "../types.ts";

// The look is all in style.css. Here is only the reaction to a move: a sweet is a bit of a jelly,
// so it stretches in the direction of the slide, squashes back and settles. Short, only "transform", ends by itself.
const style: TileStyle = {
  moved(face, { dx, dy }) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // which way it moves: horizontal slide stretches the width, vertical the height
    const horizontal = Math.abs(dx) >= Math.abs(dy);

    const stretch = horizontal ? "scale(1.07, 0.94)" : "scale(0.94, 1.07)";

    const squash = horizontal ? "scale(0.96, 1.03)" : "scale(1.03, 0.96)";

    face.animate(
      [
        { transform: "scale(1, 1)" },
        { transform: stretch, offset: 0.3 },
        { transform: squash, offset: 0.65 },
        { transform: "scale(1, 1)" },
      ],
      { duration: 280, easing: "ease-out" },
    );
  },
};

export default style;
