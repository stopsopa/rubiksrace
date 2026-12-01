import type { TileStyle } from "../types.ts";

import { overlay, play } from "../react.ts";

import crust from "./crust.ts";

const style: TileStyle = {
  // pictures of the cracked rock calculated once (a moment later the tiles show them by themselves)
  async mount(root) {
    return await crust(root);
  },

  decorate(face) {
    // every tile shows different part of the pictures of the rock and of the cracks
    face.style.setProperty("--lava-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--lava-y", `${Math.floor(Math.random() * 100)}%`);
  },
};

// a move: the rock flares up, the glow of the cracks spreads over the whole slab for a moment and cools down
style.moved = (face) => {
  play(overlay(face), [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], 480, "ease-out");
};

export default style;
