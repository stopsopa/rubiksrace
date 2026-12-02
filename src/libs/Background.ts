/**
 * Decoration behind the boards: tetris-like bricks made of tiles in the colours of the game, drifting very slowly,
 * each in its own random direction (they enter the screen from behind any of its edges), each tilted in its own way
 * and slowly turning. Faded, so they don't compete with the boards (they are visible only in the black areas around them).
 *
 * All bricks are made of tiles of the same size: half of a tile of the boards (setTile(), called by Rubiks.ts layout()).
 * They never overlap: two bricks which meet bounce off each other like solid things (physics: bounce.ts),
 * and a new brick enters the screen only where there is room for it.
 *
 * Built to cost nothing while the game is played:
 *   - each brick is a small html element, drawn by the browser once
 *   - between two bounces a brick moves and turns with constant speed, and that is ONE animation of "transform"
 *     (Web Animations API), which the browser runs by itself on the graphics card: no javascript and no drawing on any frame
 *   - javascript wakes up only to look where the bricks are (plain arithmetic on a few dozen of numbers, the DOM is not
 *     touched), and it knows when it has to look again: not before the two closest bricks can reach each other.
 *     So it sleeps for seconds while they are far apart, and looks more often only when two of them are about to meet.
 *     The DOM is touched only at a bounce (the two bricks get new animations) and when a brick leaves the screen
 * (the first version drew all bricks on a <canvas> 30 times per second and was the most expensive thing in the game)
 *
 * Nothing moves when the system setting "reduce motion" is on: bricks are just scattered and stay still.
 * Everything stops also while the page is not visible (another tab, screen off).
 *
 * Everything worth tuning is in the constants below.
 */
import { at, bounce, inertia, limit, tiles, type Body } from "./bounce.ts";

// the same as colours of the tiles in Rubiks.css
const COLORS = ["#cd071e", "#46a12a", "#3f67bb", "#ffffff", "#feed00", "#f29538"];

// shapes of the bricks: list of [column, row] of each tile
const SHAPES: [number, number][][] = [
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
  ], // I
  [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ], // O
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ], // T
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ], // L
  [
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 2],
  ], // J
  [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
  ], // S
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
  ], // Z
];

// how visible the bricks are: 0 - invisible, 1 - as strong as the tiles of the boards
const OPACITY_MIN = 0.1;
const OPACITY_MAX = 0.22;

// speed of a new brick in "heights of the screen per minute": 0.5 = brick would need two minutes from the top to the bottom.
// After bounces a brick can go in any direction, with a speed between half of the first and 1.5 of the second
const SPEED_MIN = 0.4;
const SPEED_MAX = 1;

// a brick entering the screen goes inside, but not straight: up to that many degrees to a side
const ENTER_SPREAD = 60;

// how fast the new bricks turn around, in full turns per minute: each brick gets own speed between these two
// and own direction (clockwise or the other way). A bounce changes it, up to 2 x the second one
const SPIN_MIN = 0.08;
const SPIN_MAX = 0.5;

// size of one tile of a brick, relative to a tile of the boards (the "big" tiles of the game)
const TILE_RATIO = 0.5;

// one brick for every that many tiles of area of the screen (a brick itself takes 4)
const TILES_PER_BRICK = 16;

// not fewer and not more bricks than this, whatever the screen is
const BRICKS_MIN = 4;

const BRICKS_MAX = 60;

// a tile is treated as a circle of this radius (relative to its side): the smallest circle covering everything which
// is drawn of a tile (a square smaller by the gap, with rounded corners). Circles don't overlap = nothing overlaps
const TILE_RADIUS = 0.6;

// px of air kept between two bricks, on top of what is needed for the time between two looks
const AIR = 2;

// seconds: javascript looks at the bricks not more often and not less often than this
const LOOK_MIN = 0.06;

const LOOK_MAX = 3;

// seconds: length of one animation. A brick which meets nobody for that long just gets the next one
const SEGMENT = 300;

type Brick = {
  element: HTMLElement;
  // size of the element (px), its centre is the centre of the body
  width: number;
  height: number;
  // where the brick was and how it moved when its current animation started
  body: Body;
  // distance from the centre to the farthest drawn point
  radius: number;
  animation?: Animation;
  // true: it left the screen and waits (hidden) for a free place to enter again
  waiting: boolean;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);

// (the index is always inside of the list)
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)] as T;

export default class Background {
  // covers the whole game, bricks are its children
  element: HTMLElement;
  parent: HTMLElement;
  bricks: Brick[] = [];
  width: number = 0;
  height: number = 0;
  // side of one tile of a brick with its gap (px), 0: not known yet, there are no bricks
  tile: number = 0;
  enabled: boolean = true;
  // asked to run (start() / stop()). It really runs when also the page is visible, see sync()
  running: boolean = false;
  active: boolean = false;
  timer?: ReturnType<typeof setTimeout>;
  observer: ResizeObserver;
  reducedMotion: MediaQueryList;
  onVisibility: () => void;

  /**
   * @param parent - element to cover, the background is added as its first child.
   *                 Needs "isolation: isolate" (or other stacking context) in css, the background has z-index: -1
   */
  constructor(parent: HTMLElement) {
    this.parent = parent;

    this.element = document.createElement("div");

    this.element.className = "background";

    this.element.setAttribute("aria-hidden", "true");

    parent.insertBefore(this.element, parent.firstChild);

    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.observer = new ResizeObserver(() => this.resize());

    this.observer.observe(parent);

    this.onVisibility = () => this.sync();

    document.addEventListener("visibilitychange", this.onVisibility);

    this.resize();
  }

  /**
   * Turns the whole decoration on / off (setting in the menu)
   */
  setEnabled(enabled: boolean) {
    this.enabled = enabled;

    this.element.style.display = enabled ? "" : "none";

    if (enabled) {
      this.start();
    } else {
      this.stop();
    }
  }

  /**
   * Tells how big the tiles of the boards are (their visible side, px): tiles of the bricks are half of that.
   * Called by Rubiks.ts layout() every time the boards get a size
   */
  setTile(boardTile: number) {
    // the same proportions as on the boards: what is drawn is 90% of the tile, the rest is the gap
    const tile = Math.max(0, Math.round((boardTile * TILE_RATIO) / 0.9));

    if (tile !== this.tile) {
      this.tile = tile;

      this.rebuild();
    }
  }

  start() {
    // nothing is animated when the user asked the system for less motion: bricks stay where they are
    this.running = this.enabled && !this.reducedMotion.matches;

    this.sync();
  }

  stop() {
    this.running = false;

    this.sync();
  }

  /**
   * Bricks move only when they were asked to (start()) and somebody can see them
   */
  sync() {
    const active = this.running && !document.hidden;

    if (active === this.active) {
      return;
    }

    this.active = active;

    clearTimeout(this.timer);

    if (active) {
      this.bricks.forEach((brick) => brick.animation?.play());

      this.look();
    } else {
      this.bricks.forEach((brick) => brick.animation?.pause());
    }
  }

  destroy() {
    this.stop();

    this.observer.disconnect();

    document.removeEventListener("visibilitychange", this.onVisibility);

    this.clear();

    this.element.remove();
  }

  clear() {
    clearTimeout(this.timer);

    this.bricks.forEach((brick) => {
      brick.animation?.cancel();

      brick.element.remove();
    });

    this.bricks = [];
  }

  /**
   * Size of the screen changed: everything depends on it (number of bricks, length of the journey),
   * so all bricks are made again. Rare (rotation of the device, resizing of the window)
   */
  resize() {
    const width = this.parent.clientWidth;

    const height = this.parent.clientHeight;

    if (width === this.width && height === this.height) {
      return;
    }

    this.width = width;

    this.height = height;

    this.rebuild();
  }

  /**
   * All bricks from scratch, scattered over the screen (the first picture should not be empty), none on another
   */
  rebuild() {
    this.clear();

    const { width, height, tile } = this;

    if (width <= 0 || height <= 0 || tile <= 0) {
      return;
    }

    const wanted = Math.min(
      BRICKS_MAX,
      Math.max(BRICKS_MIN, Math.round((width * height) / (tile * tile * TILES_PER_BRICK))),
    );

    for (let i = 0; i < wanted; i += 1) {
      const brick = this.create();

      this.bricks.push(brick);

      // no room (a tiny screen): it will enter from behind an edge when there is some
      if (this.place(brick, true)) {
        this.launch(brick);
      }
    }

    if (this.active) {
      this.look();
    }
  }

  /**
   * Makes one brick: the element and its shape. It is not on the screen yet, see place() and launch()
   */
  create(): Brick {
    const cells = pick(SHAPES);

    const cols = Math.max(...cells.map(([c]) => c)) + 1;

    const rows = Math.max(...cells.map(([, r]) => r)) + 1;

    const tile = this.tile;

    // the same proportions as tiles of the boards: gap 10% of the tile, rounded corners
    const gap = tile * 0.1;

    const element = document.createElement("div");

    const width = cols * tile;

    const height = rows * tile;

    element.style.width = `${width}px`;

    element.style.height = `${height}px`;

    element.style.opacity = random(OPACITY_MIN, OPACITY_MAX).toFixed(3);

    // hidden until it gets a place
    element.style.display = "none";

    cells.forEach(([c, r]) => {
      const cell = document.createElement("div");

      cell.style.left = `${c * tile + gap / 2}px`;

      cell.style.top = `${r * tile + gap / 2}px`;

      cell.style.width = cell.style.height = `${tile - gap}px`;

      cell.style.borderRadius = `${gap}px`;

      cell.style.backgroundColor = pick(COLORS);

      element.appendChild(cell);
    });

    this.element.appendChild(element);

    // centres of the tiles seen from the centre of the element: the element turns around that point
    const centres = cells.map(([c, r]): [number, number] => [
      (c + 0.5) * tile - width / 2,
      (r + 0.5) * tile - height / 2,
    ]);

    return {
      element,
      width,
      height,
      body: { x: 0, y: 0, angle: 0, vx: 0, vy: 0, omega: 0, cells: centres, inertia: inertia(centres, tile) },
      radius: Math.max(...centres.map(([x, y]) => Math.hypot(x, y))) + tile * TILE_RADIUS,
      waiting: true,
    };
  }

  /**
   * Distance between the centres of two tiles at which their bricks are treated as touching: the two circles,
   * a bit of air, and as much as two bricks can come closer before javascript looks at them again
   */
  reach() {
    return 2 * this.tile * TILE_RADIUS + AIR + this.closing() * LOOK_MIN;
  }

  /**
   * px per second: the fastest two bricks can approach each other (both at full speed, turning towards each other)
   */
  closing() {
    const { max, spin } = this.limits();

    // the longest brick ("I") reaches about 2 tiles from its centre
    return 2 * (max + spin * this.tile * 2.1);
  }

  limits() {
    return {
      min: (this.height * SPEED_MIN * 0.5) / 60,
      max: (this.height * SPEED_MAX * 1.5) / 60,
      spin: (SPIN_MAX * 2 * 2 * Math.PI) / 60,
    };
  }

  /**
   * Finds a free place for the brick and gives it a speed and a spin of a new brick.
   *
   * @param anywhere - true: anywhere on the screen, going anywhere. false: just behind one of the edges, to drift in
   * @returns false when there is no room now (the brick stays hidden, waiting)
   */
  place(brick: Brick, anywhere: boolean): boolean {
    const others = this.bricks.filter((b) => b !== brick && !b.waiting).map((b) => ({ b, body: this.now(b) }));

    // px per second
    const speed = (this.height * random(SPEED_MIN, SPEED_MAX)) / 60;

    // just out of sight
    const hidden = brick.radius + 1;

    for (let i = 0; i < 12; i += 1) {
      let x = random(0, this.width);

      let y = random(0, this.height);

      // where it goes (radians, 0: right, a quarter of a turn: down): anywhere
      let direction = random(0, 2 * Math.PI);

      if (!anywhere) {
        // behind one of the four edges (a longer edge gets more bricks), heading inside
        const spread = (random(-ENTER_SPREAD, ENTER_SPREAD) * Math.PI) / 180;

        if (Math.random() < this.width / (this.width + this.height)) {
          const top = Math.random() < 0.5;

          y = top ? -hidden : this.height + hidden;

          direction = (top ? 0.5 : 1.5) * Math.PI + spread;
        } else {
          const left = Math.random() < 0.5;

          x = left ? -hidden : this.width + hidden;

          direction = (left ? 0 : 1) * Math.PI + spread;
        }
      }

      // whole bricks as circles: more room than needed, simple and always enough
      if (others.every((o) => Math.hypot(o.body.x - x, o.body.y - y) > o.b.radius + brick.radius + this.reach())) {
        brick.body = {
          ...brick.body,
          x,
          y,
          angle: random(0, 2 * Math.PI),
          vx: speed * Math.cos(direction),
          vy: speed * Math.sin(direction),
          omega: ((Math.random() < 0.5 ? 1 : -1) * random(SPIN_MIN, SPIN_MAX) * 2 * Math.PI) / 60,
        };

        brick.waiting = false;

        brick.element.style.display = "";

        return true;
      }
    }

    brick.waiting = true;

    brick.element.style.display = "none";

    return false;
  }

  /**
   * Where the brick is right now: read from its animation, so exactly what is on the screen
   * (also after the animations were paused, or the browser was busy)
   */
  now(brick: Brick): Body {
    return at(brick.body, Number(brick.animation?.currentTime ?? 0) / 1000);
  }

  /**
   * Sends the brick from brick.body with its speed and spin: one animation the browser runs by itself
   */
  launch(brick: Brick) {
    brick.animation?.cancel();

    brick.animation = undefined;

    const place = (body: Body) =>
      `translate(${(body.x - brick.width / 2).toFixed(2)}px, ${(body.y - brick.height / 2).toFixed(2)}px) rotate(${body.angle.toFixed(4)}rad)`;

    if (this.reducedMotion.matches) {
      brick.element.style.transform = place(brick.body);

      return;
    }

    const animation = brick.element.animate(
      [{ transform: place(brick.body) }, { transform: place(at(brick.body, SEGMENT)) }],
      {
        duration: SEGMENT * 1000,
        easing: "linear",
        fill: "both",
      },
    );

    if (!this.active) {
      animation.pause();
    }

    // nobody met it for that long: the same way further
    animation.onfinish = () => {
      if (brick.animation === animation && this.bricks.includes(brick)) {
        brick.body = at(brick.body, SEGMENT);

        this.launch(brick);
      }
    };

    brick.animation = animation;
  }

  /**
   * Javascript looks at the bricks: who left the screen, who can enter, who bounces off whom.
   * Then it goes to sleep until the moment something can happen again.
   */
  look() {
    clearTimeout(this.timer);

    if (!this.active || this.bricks.length === 0) {
      return;
    }

    const reach = this.reach();

    const { min, max, spin } = this.limits();

    // out of the screen: the brick is not visible anymore, a tile further than that it is taken away
    const out = (brick: Brick, body: Body) => {
      const far = brick.radius + this.tile;

      return body.x < -far || body.x > this.width + far || body.y < -far || body.y > this.height + far;
    };

    const state = this.bricks.map((brick) => ({ brick, body: this.now(brick), changed: false }));

    // seconds until something can happen
    let sleep = LOOK_MAX;

    state.forEach((s) => {
      if (!s.brick.waiting && out(s.brick, s.body)) {
        s.brick.animation?.cancel();

        s.brick.animation = undefined;

        s.brick.waiting = true;

        s.brick.element.style.display = "none";
      }
    });

    state.forEach((s) => {
      if (s.brick.waiting && this.place(s.brick, false)) {
        s.body = s.brick.body;

        s.changed = true;
      }
    });

    for (let i = 0; i < state.length; i += 1) {
      const a = state[i];

      if (!a || a.brick.waiting) {
        continue;
      }

      for (let j = i + 1; j < state.length; j += 1) {
        const b = state[j];

        if (!b || b.brick.waiting) {
          continue;
        }

        // how fast these two can approach each other, at most (px / s): they move, and they turn
        const closing =
          Math.hypot(b.body.vx - a.body.vx, b.body.vy - a.body.vy) +
          Math.abs(a.body.omega) * a.brick.radius +
          Math.abs(b.body.omega) * b.brick.radius;

        // first whole bricks as circles (cheap): far from each other
        let gap = Math.hypot(b.body.x - a.body.x, b.body.y - a.body.y) - a.brick.radius - b.brick.radius - reach;

        if (gap <= 0) {
          // close: tile by tile
          if (bounce(a.body, b.body, reach)) {
            a.changed = true;

            b.changed = true;

            // they are leaving each other now, but each of them can be pushed into somebody else
            sleep = LOOK_MIN;

            continue;
          }

          const ta = tiles(a.body);

          const tb = tiles(b.body);

          gap = Math.min(...ta.flatMap((p) => tb.map((r) => Math.hypot(r[0] - p[0], r[1] - p[1])))) - reach;
        }

        // they can't touch sooner than this
        if (closing > 0) {
          sleep = Math.min(sleep, Math.max(0, gap) / closing);
        }
      }
    }

    state.forEach((s) => {
      if (s.changed && !s.brick.waiting) {
        limit(s.body, min, max, spin);

        s.brick.body = s.body;

        this.launch(s.brick);
      }
    });

    this.timer = setTimeout(() => this.look(), Math.max(LOOK_MIN, sleep) * 1000);
  }
}
