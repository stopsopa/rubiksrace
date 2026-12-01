import type { TileStyle } from "../types.ts";

import { play } from "../react.ts";

import veins from "./veins.ts";

const style: TileStyle = {
  // pictures of the stone drawn once into bitmaps (a moment later the tiles switch to them by themselves)
  mount(root) {
    const ready = veins(root);

    return () => {
      // also when the bitmaps come after the player already picked another style
      ready.then((remove) => remove());
    };
  },

  decorate(face) {
    // every tile is cut from another part of the slab...
    face.style.setProperty("--marble-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--marble-y", `${Math.floor(Math.random() * 100)}%`);

    // ...and at another angle, so the veins don't run the same way on all the tiles
    face.style.setProperty("--marble-angle", `${Math.floor(Math.random() * 360)}deg`);
  },
};

// a move: a heavy slab doesn't bounce, it is pushed a bit too far by its own weight and settles back
style.moved = (face, { dx, dy }) => {
  const x = Math.sign(dx) * 3.5;

  const y = Math.sign(dy) * 3.5;

  play(
    face,
    [
      { transform: "translate(0, 0)" },
      { transform: `translate(${x}%, ${y}%)`, offset: 0.55 },
      { transform: `translate(${-x * 0.25}%, ${-y * 0.25}%)`, offset: 0.82 },
      { transform: "translate(0, 0)" },
    ],
    300,
    "ease-in-out",
  );
};

export default style;
