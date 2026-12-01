import type { TileStyle } from "../types.ts";

import { overlay, play } from "../react.ts";

import crust from "./crust.ts";

const style: TileStyle = {
  // picture of the cracked crust drawn once into a bitmap (a moment later the tiles switch to it by themselves)
  mount(root) {
    crust(root);

    return () => {
      root.style.removeProperty("--lava-crust");
    };
  },

  decorate(face) {
    // every tile shows different part of the picture of the cracks...
    face.style.setProperty("--lava-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--lava-y", `${Math.floor(Math.random() * 100)}%`);

    // ...turned by a quarter of a circle (the layer is a square, so it still covers the tile) and sometimes flipped
    face.style.setProperty("--lava-turn", `${Math.floor(Math.random() * 4) * 90}deg`);
    face.style.setProperty("--lava-flip", Math.random() < 0.5 ? "1" : "-1");
  },
};

// a move: the rock flares up, the glow of the inside gets brighter for a moment and cools down
style.moved = (face) => {
  play(overlay(face), [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], 480, "ease-out");
};

export default style;
