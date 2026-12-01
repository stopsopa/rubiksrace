import type { TileStyle } from "../types.ts";

const style: TileStyle = {
  decorate(face) {
    // every frame aged a bit differently: the green patina sits in another place of each tile
    // and is a bit stronger or weaker (used by style.css, set once, never changes later)
    face.style.setProperty("--patina-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--patina-y", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--patina", (0.25 + Math.random() * 0.3).toFixed(2));
  },
};

export default style;
