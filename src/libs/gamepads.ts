import type { Direction } from "./click.ts";

/**
 * Game controllers (pads) connected to the device, read with the Gamepad API of the browser.
 *
 * Works with the d-pad and with the left stick. Only the "standard" layout of buttons is understood
 * (what browsers give for the usual xbox / playstation / switch controllers).
 *
 * A browser shows a pad to the page only after any of its buttons was pressed.
 *
 * There are no events for buttons of a pad, the state has to be asked for again and again. It is done once per frame,
 * and ONLY while at least one pad is connected: without pads nothing runs (see "no JavaScript per frame" in PERFORMANCE.md,
 * reading a few numbers is the exception which can't be avoided here).
 */

// how far the stick has to be tilted (0 - 1) to count as a direction
const STICK = 0.6;

// buttons of the d-pad in the standard layout
const DPAD: Record<Direction, number> = { Up: 12, Down: 13, Left: 14, Right: 15 };

const directions: Direction[] = ["Up", "Down", "Left", "Right"];

/**
 * Which directions are held on a pad now. The stick gives only one: the one it leans to more
 *
 * @param buttons - pressed or not, in the order of the standard layout
 * @param axes - axes of the pad, the first two are the left stick: x (right is positive) and y (down is positive)
 */
export function held(buttons: readonly boolean[], axes: readonly number[]): Direction[] {
  const list = directions.filter((direction) => buttons[DPAD[direction]] === true);

  const x = axes[0] ?? 0;

  const y = axes[1] ?? 0;

  let stick: Direction | undefined;

  if (Math.abs(x) >= STICK || Math.abs(y) >= STICK) {
    if (Math.abs(x) > Math.abs(y)) {
      stick = x > 0 ? "Right" : "Left";
    } else {
      stick = y > 0 ? "Down" : "Up";
    }
  }

  if (stick && !list.includes(stick)) {
    list.push(stick);
  }

  return list;
}

export type GamepadsOptions = {
  /**
   * A direction was just pressed (once per press, holding it doesn't repeat)
   *
   * @param pad - which of the connected pads: 0 for the first one, 1 for the second... (in the order they were connected)
   */
  onPush: (pad: number, direction: Direction) => void;
  // a pad was connected / disconnected. count: how many are connected now
  onChange?: (pad: number, connected: boolean, count: number) => void;
};

/**
 * @returns function which stops everything
 */
export default function gamepads(opt: GamepadsOptions): () => void {
  // not in every browser (and not in tests)
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
    return () => {};
  }

  // connected pads (Gamepad.index of each) in the order they were connected: the place on this list is the number of the pad
  let pads: number[] = [];

  // what was held on each pad (by Gamepad.index) the last time, to see what is new
  const before = new Map<number, Direction[]>();

  let frame: number | undefined;

  const loop = () => {
    frame = undefined;

    if (pads.length === 0) {
      return;
    }

    const all = navigator.getGamepads();

    pads.forEach((index, pad) => {
      const gamepad = all[index];

      if (!gamepad) {
        return;
      }

      const now = held(
        gamepad.buttons.map((button) => button.pressed),
        gamepad.axes,
      );

      const last = before.get(index) ?? [];

      before.set(index, now);

      now.forEach((direction) => {
        if (!last.includes(direction)) {
          opt.onPush(pad, direction);
        }
      });
    });

    frame = window.requestAnimationFrame(loop);
  };

  const connected = (e: GamepadEvent) => {
    if (pads.includes(e.gamepad.index)) {
      return;
    }

    pads.push(e.gamepad.index);

    opt.onChange?.(pads.length - 1, true, pads.length);

    if (frame === undefined) {
      frame = window.requestAnimationFrame(loop);
    }
  };

  const disconnected = (e: GamepadEvent) => {
    const pad = pads.indexOf(e.gamepad.index);

    if (pad === -1) {
      return;
    }

    pads = pads.filter((index) => index !== e.gamepad.index);

    before.delete(e.gamepad.index);

    opt.onChange?.(pad, false, pads.length);
  };

  // pads connected before this function was called (the game calls it again for every new round):
  // the browser will not announce them the second time
  for (const gamepad of navigator.getGamepads()) {
    if (gamepad) {
      pads.push(gamepad.index);
    }
  }

  if (pads.length > 0) {
    frame = window.requestAnimationFrame(loop);
  }

  window.addEventListener("gamepadconnected", connected);

  window.addEventListener("gamepaddisconnected", disconnected);

  return () => {
    window.removeEventListener("gamepadconnected", connected);

    window.removeEventListener("gamepaddisconnected", disconnected);

    if (frame !== undefined) {
      window.cancelAnimationFrame(frame);
    }

    pads = [];
  };
}
