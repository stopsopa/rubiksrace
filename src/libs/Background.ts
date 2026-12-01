/**
 * Decoration behind the boards: tetris-like bricks made of tiles in the colours of the game, drifting very slowly,
 * half of them down and half up (the game is played from both sides of the screen), each tilted in its own direction
 * and slowly turning. Faded, so they don't compete with the boards (they are visible only in the black areas around them).
 *
 * One <canvas> stretched over the whole game, drawn about 30 times per second (the movement is slow, more is not needed).
 * Nothing moves when the system setting "reduce motion" is on: bricks are just scattered and stay still.
 *
 * Everything worth tuning is in the constants below.
 */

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

// speed of falling in "heights of the screen per minute": 0.5 = brick needs two minutes from the top to the bottom
const SPEED_MIN = 0.25;
const SPEED_MAX = 0.7;

// how fast the bricks turn around, in full turns per minute: each brick gets own speed between these two
// and own direction (clockwise or the other way). Both 0 - they only keep their tilt
const SPIN_MIN = 0.08;
const SPIN_MAX = 0.5;

// size of one tile of a brick, relative to the shorter side of the screen
const TILE_MIN = 0.045;
const TILE_MAX = 0.085;

// one brick for every that many square px of the screen
const AREA_PER_BRICK = 55000;

const FRAME_MS = 1000 / 30;

type Brick = {
  cells: [number, number][];
  colors: string[];
  // position of the centre of the brick (px) and size of one tile (px)
  x: number;
  y: number;
  tile: number;
  // px per second, positive - falls down, negative - goes up
  speed: number;
  // tilt in radians and how fast it changes (radians per second)
  angle: number;
  spin: number;
  // distance from the centre to the farthest corner (px): the brick is out of the screen when it is further than that
  radius: number;
  opacity: number;
  // size of the brick in tiles
  cols: number;
  rows: number;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);

// (the index is always inside of the list)
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)] as T;

export default class Background {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  parent: HTMLElement;
  bricks: Brick[] = [];
  width: number = 0;
  height: number = 0;
  enabled: boolean = true;
  running: boolean = false;
  frame: number = 0;
  last: number = 0;
  observer: ResizeObserver;
  reducedMotion: MediaQueryList;

  /**
   * @param parent - element to cover, the canvas is added as its first child.
   *                 Needs "isolation: isolate" (or other stacking context) in css, the canvas has z-index: -1
   */
  constructor(parent: HTMLElement) {
    this.parent = parent;

    this.canvas = document.createElement("canvas");

    this.canvas.className = "background";

    this.canvas.setAttribute("aria-hidden", "true");

    this.ctx = this.canvas.getContext("2d");

    parent.insertBefore(this.canvas, parent.firstChild);

    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.observer = new ResizeObserver(() => this.resize());

    this.observer.observe(parent);

    this.resize();
  }

  /**
   * Turns the whole decoration on / off (setting in the menu)
   */
  setEnabled(enabled: boolean) {
    this.enabled = enabled;

    this.canvas.style.display = enabled ? "" : "none";

    if (enabled) {
      this.start();
    } else {
      this.stop();
    }
  }

  start() {
    if (this.running || !this.enabled) {
      return;
    }

    // nothing is animated when the user asked the system for less motion: one still picture
    if (this.reducedMotion.matches) {
      this.draw();

      return;
    }

    this.running = true;

    this.last = 0;

    const loop = (now: number) => {
      if (!this.running) {
        return;
      }

      this.frame = window.requestAnimationFrame(loop);

      if (this.last === 0) {
        this.last = now;
      }

      const elapsed = now - this.last;

      if (elapsed < FRAME_MS) {
        return;
      }

      this.last = now;

      // after a pause (tab in the background) don't jump: at most 100ms at once
      this.step(Math.min(elapsed, 100) / 1000);

      this.draw();
    };

    this.frame = window.requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;

    window.cancelAnimationFrame(this.frame);
  }

  destroy() {
    this.stop();

    this.observer.disconnect();

    this.canvas.remove();
  }

  resize() {
    const width = this.parent.clientWidth;

    const height = this.parent.clientHeight;

    if (width === this.width && height === this.height) {
      return;
    }

    // sharp on retina, but not more than 2: bigger canvas costs battery and nobody sees the difference in faded shapes
    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(width * ratio);

    this.canvas.height = Math.round(height * ratio);

    this.ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);

    // keep the bricks where they were, proportionally
    if (this.width > 0 && this.height > 0) {
      this.bricks.forEach((brick) => {
        brick.x *= width / this.width;
        brick.y *= height / this.height;
      });
    }

    this.width = width;

    this.height = height;

    const wanted = width > 0 && height > 0 ? Math.max(4, Math.round((width * height) / AREA_PER_BRICK)) : 0;

    while (this.bricks.length < wanted) {
      this.bricks.push(this.create(true));
    }

    this.bricks.length = wanted;

    this.draw();
  }

  /**
   * @param anywhere - true: somewhere on the screen (the first picture), false: just above the top edge
   */
  create(anywhere: boolean): Brick {
    const shape = pick(SHAPES);

    const cells = shape.map(([c, r]): [number, number] => [c, r]);

    const cols = Math.max(...cells.map(([c]) => c)) + 1;

    const rows = Math.max(...cells.map(([, r]) => r)) + 1;

    const tile = Math.min(this.width, this.height) * random(TILE_MIN, TILE_MAX);

    const radius = (Math.hypot(cols, rows) * tile) / 2;

    // half of the bricks go up
    const direction = Math.random() < 0.5 ? 1 : -1;

    let y: number;

    if (anywhere) {
      y = random(-radius, this.height + radius);
    } else {
      // just behind the edge it comes from, some of them a bit later than others
      const delay = random(0, this.height * 0.2);

      y = direction === 1 ? -radius - delay : this.height + radius + delay;
    }

    return {
      cells,
      colors: cells.map(() => pick(COLORS)),
      x: random(0, this.width),
      y,
      tile,
      speed: (direction * this.height * random(SPEED_MIN, SPEED_MAX)) / 60,
      angle: random(0, Math.PI * 2),
      spin: ((Math.random() < 0.5 ? 1 : -1) * random(SPIN_MIN, SPIN_MAX) * Math.PI * 2) / 60,
      radius,
      opacity: random(OPACITY_MIN, OPACITY_MAX),
      cols,
      rows,
    };
  }

  step(seconds: number) {
    for (const [i, brick] of this.bricks.entries()) {
      brick.y += brick.speed * seconds;

      brick.angle += brick.spin * seconds;

      // left the screen (through the bottom when falling, through the top when going up): new one comes in
      if (brick.speed > 0 ? brick.y - brick.radius > this.height : brick.y + brick.radius < 0) {
        this.bricks[i] = this.create(false);
      }
    }
  }

  draw() {
    const ctx = this.ctx;

    if (!ctx) {
      return;
    }

    ctx.clearRect(0, 0, this.width, this.height);

    for (const brick of this.bricks) {
      // the same proportions as tiles of the boards: gap 10% of the tile, rounded corners
      const gap = brick.tile * 0.1;

      const size = brick.tile - gap;

      const radius = gap;

      ctx.globalAlpha = brick.opacity;

      // tiles are drawn around the centre of the brick, turned by its tilt
      ctx.save();

      ctx.translate(brick.x, brick.y);

      ctx.rotate(brick.angle);

      const left = (-brick.cols * brick.tile) / 2;

      const top = (-brick.rows * brick.tile) / 2;

      brick.cells.forEach(([c, r], i) => {
        const x = left + c * brick.tile + gap / 2;

        const y = top + r * brick.tile + gap / 2;

        ctx.fillStyle = brick.colors[i] ?? "#ffffff";

        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + size, y, x + size, y + size, radius);
        ctx.arcTo(x + size, y + size, x, y + size, radius);
        ctx.arcTo(x, y + size, x, y, radius);
        ctx.arcTo(x, y, x + size, y, radius);
        ctx.closePath();
        ctx.fill();
      });

      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }
}
