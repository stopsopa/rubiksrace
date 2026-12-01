/**
 * Pictures of the cracked rock used by the lava look, calculated ONCE when the style is picked:
 *
 *   --lava-rock   the black rock itself: every plate a slightly different dark grey, rough surface
 *   --lava-halo   where the glow of the cracks reaches: wide and soft (used as a mask of a layer in the colour of the tile)
 *   --lava-core   the cracks themselves: thin and sharp (mask of a layer in the hottest, almost white colour)
 *
 * The cracks are edges of a "Voronoi" pattern: points are scattered over the picture and every pixel belongs to
 * the closest point. Where two such areas meet there is a straight edge, and the edges together make exactly
 * the net of angular plates a cracked crust has. Two nets are laid over each other: a coarse one (big plates,
 * main wide cracks) and a fine one (thin side cracks, only in some places), like in a real cooled lava flow.
 * Straight edges would look like a drawing, not like rock: before the nets are read every place is pushed aside
 * by a smooth random amount (a big slow push + a small quick one), which bends and roughens all the cracks.
 *
 * A bitmap is made once (a fraction of a second) and then drawing a tile with it is a plain copy.
 * If anything fails the css variables are not set and the tiles are plain dark slabs glowing in their colour
 * (see style.css): less pretty, but the colours are still obvious.
 */

// px of the side of the pictures. Tiles show a part of them (see background-size in style.css)
const SIZE = 768;

// how many plates along the side of the picture: main cracks / thin side cracks
const COARSE = 5;
const FINE = 10;

type Points = { n: number; x: Float32Array; y: Float32Array; shade: Float32Array };

/**
 * One point in every cell of an n x n grid, moved randomly inside of its cell: scattered evenly, but not regular
 */
function scatter(n: number): Points {
  const x = new Float32Array(n * n);
  const y = new Float32Array(n * n);
  const shade = new Float32Array(n * n);

  for (let i = 0; i < n * n; i += 1) {
    x[i] = (i % n) + 0.12 + Math.random() * 0.76;
    y[i] = Math.floor(i / n) + 0.12 + Math.random() * 0.76;
    shade[i] = Math.random();
  }

  return { n, x, y, shade };
}

/**
 * For the place (px, py), given in cells of the grid of the points:
 *   edge  - 0 exactly on the border between two plates, grows with the distance from it
 *   shade - random number of the plate the place belongs to
 */
function nearest(points: Points, px: number, py: number, reach: number): { edge: number; shade: number } {
  const { n } = points;

  const cx = Math.floor(px);
  const cy = Math.floor(py);

  let first = Infinity;
  let second = Infinity;
  let shade = 0;

  for (let gy = cy - reach; gy <= cy + reach; gy += 1) {
    if (gy < 0 || gy >= n) {
      continue;
    }

    for (let gx = cx - reach; gx <= cx + reach; gx += 1) {
      if (gx < 0 || gx >= n) {
        continue;
      }

      const i = gy * n + gx;

      const dx = (points.x[i] ?? 0) - px;
      const dy = (points.y[i] ?? 0) - py;

      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < first) {
        second = first;
        first = distance;
        shade = points.shade[i] ?? 0;
      } else if (distance < second) {
        second = distance;
      }
    }
  }

  return { edge: second - first, shade };
}

/**
 * Smooth random field (values 0 - 1 changing slowly from place to place), for things which should vary gently:
 * width of the cracks, where the thin cracks are
 */
function field(cells: number): (u: number, v: number) => number {
  const side = cells + 1;

  const values = Float32Array.from({ length: side * side }, () => Math.random());

  return (u, v) => {
    const x = u * cells;
    const y = v * cells;

    const x0 = Math.min(Math.floor(x), cells - 1);
    const y0 = Math.min(Math.floor(y), cells - 1);

    const fx = x - x0;
    const fy = y - y0;

    // smoother than straight lines between the values
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const a = values[y0 * side + x0] ?? 0;
    const b = values[y0 * side + x0 + 1] ?? 0;
    const c = values[(y0 + 1) * side + x0] ?? 0;
    const d = values[(y0 + 1) * side + x0 + 1] ?? 0;

    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

// 1 at edge 0, falling smoothly to 0 at the given width
function line(edge: number, width: number): number {
  const t = Math.min(Math.max(edge / width, 0), 1);

  return 1 - t * t * (3 - 2 * t);
}

function toUrl(pixels: Uint8ClampedArray): Promise<string> {
  const canvas = document.createElement("canvas");

  canvas.width = canvas.height = SIZE;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("lava/crust.ts error: canvas is not available");
  }

  const image = ctx.createImageData(SIZE, SIZE);

  image.data.set(pixels);

  ctx.putImageData(image, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(URL.createObjectURL(blob));
      } else {
        reject(new Error("lava/crust.ts error: bitmap can't be created"));
      }
    }, "image/png");
  });
}

/**
 * @param root - main element of the game (.rubiks), the pictures are set on it as css variables
 * @returns function removing them (and freeing the memory), undefined when the pictures could not be made
 */
export default async function crust(root: HTMLElement): Promise<(() => void) | undefined> {
  try {
    const coarse = scatter(COARSE);
    const fine = scatter(FINE);

    const width = field(4);
    const patches = field(4);

    // how far every place is pushed aside before the nets are read: slow big waves and small quick ones, in both directions
    const bendX = field(7);
    const bendY = field(7);
    const roughX = field(34);
    const roughY = field(34);

    const rock = new Uint8ClampedArray(SIZE * SIZE * 4);
    const halo = new Uint8ClampedArray(SIZE * SIZE * 4);
    const core = new Uint8ClampedArray(SIZE * SIZE * 4);

    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const u = x / SIZE;
        const v = y / SIZE;

        // the place the nets are read at: the real one pushed aside (in parts of the picture)
        const pu = u + (bendX(u, v) - 0.5) * 0.11 + (roughX(u, v) - 0.5) * 0.016;
        const pv = v + (bendY(u, v) - 0.5) * 0.11 + (roughY(u, v) - 0.5) * 0.016;

        const big = nearest(coarse, pu * COARSE, pv * COARSE, 2);
        const small = nearest(fine, pu * FINE, pv * FINE, 1);

        // main cracks are wide in some places and hair-thin in others
        const w = 0.3 + width(u, v) * 1.5;

        // thin side cracks exist only in a few patches, and they are in units of the smaller plates: scaled to the big ones
        const some = line(0.72 - patches(u, v), 0.2);
        const thin = (small.edge * COARSE) / FINE;

        const coreValue = Math.max(line(big.edge, 0.04 * w), some * 0.7 * line(thin, 0.02));

        // glow: strong right at the crack, fading quickly, with a faint wide tail
        const near = line(big.edge, 0.13 * w);
        const far = line(big.edge, 0.34 * w);

        const haloValue = Math.max(near * near * 0.95, far * far * 0.4, some * 0.45 * line(thin, 0.08));

        const i = (y * SIZE + x) * 4;

        // masks: only the transparency matters
        halo[i + 3] = haloValue * 235;
        core[i + 3] = coreValue * 255;

        // rock: every plate its own dark grey, smaller plates inside of it a touch different, rough grain on top
        const grey = 6 + big.shade * 15 + small.shade * 8 + Math.random() * Math.random() * 22;

        rock[i] = grey + 2;
        rock[i + 1] = grey;
        rock[i + 2] = grey - 1;
        rock[i + 3] = 255;
      }
    }

    const urls = await Promise.all([toUrl(rock), toUrl(halo), toUrl(core)]);

    const names = ["--lava-rock", "--lava-halo", "--lava-core"];

    names.forEach((name, i) => root.style.setProperty(name, `url("${urls[i]}")`));

    // tells the css that the cracks are there: the plain glow of the slab can step back (see style.css)
    root.style.setProperty("--lava-ready", "1");

    return () => {
      [...names, "--lava-ready"].forEach((name) => root.style.removeProperty(name));

      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  } catch (e) {
    console.log("lava/crust.ts: staying without the cracks", e);
  }
}
