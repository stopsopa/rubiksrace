import type { TileStyle } from "../types.ts";

import { overlay, play } from "../react.ts";

// everything is in style.css: glass is the same on every tile and it doesn't react to moves,
// so there is nothing to make or to animate here
const style: TileStyle = {};

// a move: a soft streak of light glides across the glass
style.moved = (face, { dx, dy }) => {
  // the streak travels the same way as the tile
  const x = dx !== 0 ? Math.sign(dx) : Math.sign(dy);

  play(
    overlay(face),
    [
      { transform: `translateX(${-130 * x}%) skewX(-20deg)`, opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { opacity: 1, offset: 0.7 },
      { transform: `translateX(${130 * x}%) skewX(-20deg)`, opacity: 0 },
    ],
    460,
    "ease-in-out",
  );
};

export default style;
