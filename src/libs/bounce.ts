/**
 * Physics of the bricks of the background (Background.ts): how they move and how two of them bounce off each other.
 * Only numbers, no DOM, covered by unit tests.
 *
 * A brick is a rigid body made of round tiles: every tile is treated as a circle (the same for all tiles),
 * so "do two bricks touch" is "is any tile of one closer to any tile of the other than `reach`".
 * All bricks weigh the same (each one is made of the same number of the same tiles).
 */
export type Body = {
  // centre of the brick, px
  x: number;
  y: number;
  // radians
  angle: number;
  // px per second
  vx: number;
  vy: number;
  // radians per second
  omega: number;
  // centres of the tiles relative to the centre of the brick, before the rotation, px
  cells: [number, number][];
  // moment of inertia for mass 1: how hard it is to spin the brick, see inertia()
  inertia: number;
};

/**
 * @param cells - as in Body
 * @param tile - length of the side of one tile, px
 */
export function inertia(cells: [number, number][], tile: number): number {
  // each tile: a square around its own centre (side² / 6) moved away from the centre of the brick (distance²)
  const sum = cells.reduce((acc, [x, y]) => acc + x * x + y * y + (tile * tile) / 6, 0);

  return sum / Math.max(1, cells.length);
}

/**
 * The same body after given time of moving and turning with constant speed (a copy, the original is not changed)
 */
export function at(body: Body, seconds: number): Body {
  return {
    ...body,
    x: body.x + body.vx * seconds,
    y: body.y + body.vy * seconds,
    angle: body.angle + body.omega * seconds,
  };
}

/**
 * Centres of the tiles on the screen
 */
export function tiles(body: Body): [number, number][] {
  const cos = Math.cos(body.angle);

  const sin = Math.sin(body.angle);

  return body.cells.map(([x, y]) => [body.x + x * cos - y * sin, body.y + x * sin + y * cos]);
}

/**
 * Two bricks which touch (or will in a moment) and are getting closer bounce off each other: both get new speeds
 * and new spins, as two equal rigid bodies in a perfectly elastic collision (nothing is lost, they never stick).
 *
 * @param reach - distance between the centres of two tiles at which the bricks are treated as touching, px
 * @returns true when the bodies were changed. false: they are too far, or already moving apart
 */
export function bounce(a: Body, b: Body, reach: number): boolean {
  const ta = tiles(a);

  const tb = tiles(b);

  // the pair of tiles which is the closest: that is where they hit
  let best = Infinity;

  let pa: [number, number] | undefined;

  let pb: [number, number] | undefined;

  for (const p of ta) {
    for (const r of tb) {
      const d = Math.hypot(r[0] - p[0], r[1] - p[1]);

      if (d < best) {
        best = d;

        pa = p;

        pb = r;
      }
    }
  }

  if (!pa || !pb || best >= reach) {
    return false;
  }

  // direction of the hit: from the tile of a to the tile of b (any direction when they are exactly in the same place)
  let nx = 1;

  let ny = 0;

  if (best > 1e-6) {
    nx = (pb[0] - pa[0]) / best;

    ny = (pb[1] - pa[1]) / best;
  }

  // the point where they touch: half way between the two tiles, and where it is seen from the centre of each brick
  const cx = (pa[0] + pb[0]) / 2;

  const cy = (pa[1] + pb[1]) / 2;

  const rax = cx - a.x;

  const ray = cy - a.y;

  const rbx = cx - b.x;

  const rby = cy - b.y;

  // speed of that point of each brick: the brick moves and turns
  const vax = a.vx - a.omega * ray;

  const vay = a.vy + a.omega * rax;

  const vbx = b.vx - b.omega * rby;

  const vby = b.vy + b.omega * rbx;

  // how fast they approach each other there, below 0: they do
  const closing = (vbx - vax) * nx + (vby - vay) * ny;

  if (closing >= 0) {
    return false;
  }

  // a hit away from the centre also spins the brick
  const crossA = rax * ny - ray * nx;

  const crossB = rbx * ny - rby * nx;

  // strength of the hit (impulse): both have mass 1, elastic collision
  const j = (-2 * closing) / (2 + (crossA * crossA) / a.inertia + (crossB * crossB) / b.inertia);

  a.vx -= j * nx;

  a.vy -= j * ny;

  a.omega -= (j * crossA) / a.inertia;

  b.vx += j * nx;

  b.vy += j * ny;

  b.omega += (j * crossB) / b.inertia;

  return true;
}

/**
 * Keeps the brick calm after a hit: not faster than given limits, and never (almost) standing still
 *
 * @param min - px per second
 * @param max - px per second
 * @param spin - radians per second, the fastest turning in any direction
 */
export function limit(body: Body, min: number, max: number, spin: number) {
  const speed = Math.hypot(body.vx, body.vy);

  if (speed > max) {
    body.vx *= max / speed;

    body.vy *= max / speed;
  } else if (speed < min) {
    if (speed > 1e-6) {
      body.vx *= min / speed;

      body.vy *= min / speed;
    } else {
      // stopped completely: any direction is as good as another
      body.vy = min;
    }
  }

  body.omega = Math.max(-spin, Math.min(spin, body.omega));
}
