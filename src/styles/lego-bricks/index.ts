import type { TileStyle } from "../types.ts";

import { play } from "../react.ts";

// everything is drawn by style.css (the 16 studs are one repeated gradient, not elements): nothing to do here
const style: TileStyle = {};

// a move: the brick is pressed down and clicks into place, like a brick snapped onto a plate
style.moved = (face) => {
  play(
    face,
    [
      { transform: "scale(1)" },
      { transform: "scale(0.92)", offset: 0.3 },
      { transform: "scale(1.035)", offset: 0.62 },
      { transform: "scale(1)" },
    ],
    210,
    "ease-out",
  );
};

export default style;
