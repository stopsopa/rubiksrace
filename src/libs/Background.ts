/**
 * Decoration behind the boards: tetris-like bricks made of tiles in the colours of the game, drifting very slowly,
 * half of them down and half up (the game is played from both sides of the screen), each tilted in its own direction
 * and slowly turning. Faded, so they don't compete with the boards (they are visible only in the black areas around them).
 *
 * Built to cost nothing while the game is played:
 *   - each brick is a small html element, drawn by the browser once
 *   - its whole journey through the screen is ONE animation of "transform" (Web Animations API), which the browser
 *     runs by itself on the graphics card: no javascript and no drawing on any frame
 *   - javascript wakes up only when a brick leaves the screen (once per a minute or two for each brick), to send a new one
 * (the first version drew all bricks on a <canvas> 30 times per second and was the most expensive thing in the game)
 *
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

type Brick = {
  element: HTMLElement;
  animation?: Animation;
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
  enabled: boolean = true;
  running: boolean = false;
  observer: ResizeObserver;
  reducedMotion: MediaQueryList;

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

  start() {
    if (this.running || !this.enabled) {
      return;
    }

    // nothing is animated when the user asked the system for less motion: bricks stay where they are
    if (this.reducedMotion.matches) {
      return;
    }

    this.running = true;

    this.bricks.forEach((brick) => brick.animation?.play());
  }

  stop() {
    this.running = false;

    this.bricks.forEach((brick) => brick.animation?.pause());
  }

  destroy() {
    this.stop();

    this.observer.disconnect();

    this.clear();

    this.element.remove();
  }

  clear() {
    this.bricks.forEach((brick) => {
      brick.animation?.cancel();

      brick.element.remove();
    });

    this.bricks = [];
  }

  /**
   * Size of the screen changed: everything depends on it (number of bricks, their size, length of the journey),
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

    this.clear();

    const wanted = width > 0 && height > 0 ? Math.max(4, Math.round((width * height) / AREA_PER_BRICK)) : 0;

    for (let i = 0; i < wanted; i += 1) {
      this.bricks.push(this.create(true));
    }
  }

  /**
   * Makes one brick and sends it on its journey through the screen
   *
   * @param anywhere - true: it starts somewhere in the middle of the journey (the first picture should not be empty),
   *                   false: it starts behind the edge of the screen
   */
  create(anywhere: boolean): Brick {
    const cells = pick(SHAPES);

    const cols = Math.max(...cells.map(([c]) => c)) + 1;

    const rows = Math.max(...cells.map(([, r]) => r)) + 1;

    const tile = Math.round(Math.min(this.width, this.height) * random(TILE_MIN, TILE_MAX));

    // the same proportions as tiles of the boards: gap 10% of the tile, rounded corners
    const gap = tile * 0.1;

    const element = document.createElement("div");

    element.style.width = `${cols * tile}px`;

    element.style.height = `${rows * tile}px`;

    element.style.opacity = random(OPACITY_MIN, OPACITY_MAX).toFixed(3);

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

    // distance from the centre to the farthest corner: the brick is out of the screen when its centre is further than that
    const radius = (Math.hypot(cols, rows) * tile) / 2;

    // half of the bricks go up
    const down = Math.random() < 0.5;

    // position of the top left corner of the brick: x never changes, y goes from behind one edge to behind the other
    const x = random(0, this.width) - (cols * tile) / 2;

    const before = -radius - (rows * tile) / 2;

    const after = this.height + radius - (rows * tile) / 2;

    const from = down ? before : after;

    const to = down ? after : before;

    // px per second, the same idea as before: brick needs 1.5 - 4 minutes for the height of the screen
    const speed = (this.height * random(SPEED_MIN, SPEED_MAX)) / 60;

    const seconds = Math.abs(to - from) / speed;

    // tilt at the start and how much it turns during the journey (degrees)
    const angle = random(0, 360);

    const spin = (Math.random() < 0.5 ? 1 : -1) * random(SPIN_MIN, SPIN_MAX) * 360 * (seconds / 60);

    const brick: Brick = { element };

    const place = (y: number, deg: number) =>
      `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${deg.toFixed(1)}deg)`;

    if (this.reducedMotion.matches) {
      element.style.transform = place(random(before, after), angle);

      return brick;
    }

    const animation = element.animate([{ transform: place(from, angle) }, { transform: place(to, angle + spin) }], {
      duration: seconds * 1000,
      easing: "linear",
      fill: "both",
    });

    if (anywhere) {
      animation.currentTime = random(0, seconds * 1000);
    }

    if (!this.running) {
      animation.pause();
    }

    // left the screen: new brick comes in from behind an edge
    animation.onfinish = () => {
      const index = this.bricks.indexOf(brick);

      if (index === -1) {
        return;
      }

      element.remove();

      this.bricks[index] = this.create(false);
    };

    brick.animation = animation;

    return brick;
  }
}
