import type { TileStyle } from "../types.ts";

import { play } from "../react.ts";

const style: TileStyle = {
  decorate(face) {
    // every frame aged a bit differently: the green patina sits in another place of each tile
    // and is a bit stronger or weaker (used by style.css, set once, never changes later)
    face.style.setProperty("--patina-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--patina-y", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--patina", (0.25 + Math.random() * 0.3).toFixed(2));
  },
};

// a move: a mechanical clunk. The plate jolts back against the direction of the move in two hard steps and locks in place
style.moved = (face, { dx, dy }) => {
  const x = -Math.sign(dx) * 3;

  const y = -Math.sign(dy) * 3;

  play(
    face,
    [
      { transform: "translate(0, 0)" },
      { transform: `translate(${x}%, ${y}%)`, offset: 0.3 },
      { transform: `translate(${-x * 0.4}%, ${-y * 0.4}%)`, offset: 0.65 },
      { transform: "translate(0, 0)" },
    ],
    240,
    "steps(6, end)",
  );
};

export default style;
