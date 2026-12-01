import type { TileStyle } from "../types.ts";

import { play } from "../react.ts";

const style: TileStyle = {
  decorate(face) {
    // every note is stuck a bit crooked: turned by -2.5 ... 2.5 degrees
    face.style.setProperty("--note-tilt", `${(Math.random() * 5 - 2.5).toFixed(2)}deg`);

    // which bottom corner lifts: 1 = right, -1 = left (the top is held by the glue)
    face.style.setProperty("--note-flip", Math.random() < 0.5 ? "1" : "-1");

    // how much it lifts: 17 - 25 percent of the side of the note
    face.style.setProperty("--note-curl", (0.17 + Math.random() * 0.08).toFixed(3));

    // every note shows a different part of the grain of the paper
    face.style.setProperty("--note-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--note-y", `${Math.floor(Math.random() * 100)}%`);
  },
};

// a move: the note flutters, swinging against the direction of the move and settling in a few smaller swings
style.moved = (face, { dx, dy }) => {
  const side = dx !== 0 ? Math.sign(dx) : Math.sign(dy);

  play(
    face,
    [
      { transform: "rotate(0deg)" },
      { transform: `rotate(${-5 * side}deg)`, offset: 0.25 },
      { transform: `rotate(${3 * side}deg)`, offset: 0.55 },
      { transform: `rotate(${-1.2 * side}deg)`, offset: 0.8 },
      { transform: "rotate(0deg)" },
    ],
    400,
    "ease-in-out",
  );
};

export default style;
