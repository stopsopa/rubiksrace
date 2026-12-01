import type { TileStyle } from "../types.ts";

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

export default style;
