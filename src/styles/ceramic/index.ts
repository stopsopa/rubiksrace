import type { TileStyle } from "../types.ts";

import { play } from "../react.ts";

import texture from "./texture.ts";

const style: TileStyle = {
  // noise of the glaze drawn once into bitmaps (a moment later the tiles switch to them by themselves)
  mount(root) {
    texture(root);

    return () => {
      root.style.removeProperty("--tile-specks");
      root.style.removeProperty("--tile-stains");
    };
  },

  decorate(face) {
    // every tile shows different part of the noise and is fired a bit differently
    face.style.setProperty("--tile-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--tile-y", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--tile-shade", (Math.random() * 0.07).toFixed(3));

    // dents: 2 - 5 tiny shallow chips in the edges, each in a random place of a random edge
    // (5 is the number of layers of the mask in style.css)
    const dents = 2 + Math.floor(Math.random() * 4);

    for (let i = 1; i <= dents; i += 1) {
      // not too close to the corners, they are rounded
      const along = `${(16 + Math.random() * 68).toFixed(1)}%`;

      const edge = Math.random() < 0.5 ? "0%" : "100%";

      const horizontal = Math.random() < 0.5;

      // percent of the tile: longer along the edge (2.5 - 6), shallow into the tile (1 - 2.2)
      const long = `${(2.5 + Math.random() * 3.5).toFixed(2)}%`;

      const deep = `${(1 + Math.random() * 1.2).toFixed(2)}%`;

      face.style.setProperty(`--dent-${i}-x`, horizontal ? along : edge);
      face.style.setProperty(`--dent-${i}-y`, horizontal ? edge : along);
      face.style.setProperty(`--dent-${i}-rx`, horizontal ? long : deep);
      face.style.setProperty(`--dent-${i}-ry`, horizontal ? deep : long);
    }
  },
};

// a move: the tile is pressed a little and springs back, like a ceramic piece tapped with a finger
style.moved = (face) => {
  play(
    face,
    [
      { transform: "scale(1)" },
      { transform: "scale(0.955)", offset: 0.35 },
      { transform: "scale(1.012)", offset: 0.75 },
      { transform: "scale(1)" },
    ],
    230,
  );
};

export default style;
