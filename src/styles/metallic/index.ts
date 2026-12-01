import type { TileStyle } from "../types.ts";

import { overlay, play } from "../react.ts";

// side of the bitmap with the brushing lines in px. It is stretched over tiles of any size (see background-size
// in style.css), so it has to be big enough to stay sharp on a big tile
const SIZE = 512;

/**
 * Picture of brushed metal: horizontal lighter and darker lines of different thickness and length,
 * on a transparent background (it is laid over the colour of the tile).
 * Drawn once when the style is picked, later every tile only copies a part of it.
 *
 * @returns address of the bitmap (blob:...), undefined when it can't be made (the css then stays with its plain lines)
 */
async function brushing(): Promise<string | undefined> {
  const canvas = document.createElement("canvas");

  canvas.width = canvas.height = SIZE;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return undefined;
  }

  // three passes: wide soft bands, medium lines, hair-thin scratches.
  // [thickness in px, how many, the strongest opacity, the shortest length as part of the width]
  const passes: [number, number, number, number][] = [
    [9, 70, 0.07, 0.6],
    [3, 260, 0.1, 0.3],
    [1, 900, 0.16, 0.12],
  ];

  for (const [thickness, count, opacity, shortest] of passes) {
    for (let i = 0; i < count; i += 1) {
      const length = SIZE * (shortest + Math.random() * (1 - shortest));

      const x = Math.random() * SIZE - length / 2;

      const y = Math.floor(Math.random() * SIZE);

      // half of the lines catch the light, half are in the shadow
      const tone = Math.random() < 0.5 ? 255 : 0;

      const alpha = Math.random() * opacity;

      // a line fades out at both ends, like a real scratch
      const gradient = ctx.createLinearGradient(x, 0, x + length, 0);

      gradient.addColorStop(0, `rgb(${tone} ${tone} ${tone} / 0)`);
      gradient.addColorStop(0.2, `rgb(${tone} ${tone} ${tone} / ${alpha.toFixed(3)})`);
      gradient.addColorStop(0.8, `rgb(${tone} ${tone} ${tone} / ${alpha.toFixed(3)})`);
      gradient.addColorStop(1, `rgb(${tone} ${tone} ${tone} / 0)`);

      ctx.fillStyle = gradient;

      ctx.fillRect(x, y, length, thickness);
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

  return blob ? URL.createObjectURL(blob) : undefined;
}

const style: TileStyle = {
  // brushing lines drawn once into a bitmap, all tiles use it through the css variable --metal-brush
  async mount(root) {
    let url: string | undefined;

    try {
      url = await brushing();
    } catch {
      // no bitmap: the plain lines from style.css are enough
    }

    if (!url) {
      return undefined;
    }

    root.style.setProperty("--metal-brush", `url("${url}")`);

    return () => {
      root.style.removeProperty("--metal-brush");

      URL.revokeObjectURL(url);
    };
  },

  decorate(face) {
    // the reflection crosses every plate in a slightly different place (percent of the diagonal),
    // so the board doesn't look like stamped from one tile
    face.style.setProperty("--metal-band", `${(24 + Math.random() * 30).toFixed(1)}%`);

    // every tile shows a different part of the picture of the brushing
    face.style.setProperty("--metal-x", `${Math.floor(Math.random() * 100)}%`);
    face.style.setProperty("--metal-y", `${Math.floor(Math.random() * 100)}%`);
  },
};

// a move: a sharp glint runs across the metal, like a plate catching the light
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
    320,
    "ease-in-out",
  );
};

export default style;
