/**
 * Lets the user turn an element around its centre with a finger (or mouse / pen): the element follows the finger,
 * and when released it snaps to the closer of the two positions: 0 or 180 degrees.
 *
 * The element is expected to get its final position from css (which follows what onSnap() sets),
 * this function only drives the inline transform during the gesture and the snap animation.
 */
export type DragRotateOptions = {
  // false - gesture is ignored (checked when the finger goes down)
  enabled: () => boolean;
  // current position of the element in degrees: 0 or 180
  getAngle: () => 0 | 180;
  // called when the finger is released, with the position the element snaps to
  onSnap: (angle: 0 | 180) => void;
  // css selector of things inside which have to stay usable (fields, buttons): gesture can't start on them
  ignore: string;
  // default 10: how many px the finger has to move before it is a turn and not a tap
  threshold?: number;
  // default 400: duration of the snap animation in ms
  duration?: number;
};

/**
 * -180 < angle <= 180
 */
export function normalize(angle: number): number {
  const a = ((angle % 360) + 360) % 360;

  return a > 180 ? a - 360 : a;
}

/**
 * Which of the two positions is closer to given angle
 */
export function snap(angle: number): 0 | 180 {
  return Math.abs(normalize(angle)) < 90 ? 0 : 180;
}

/**
 * @returns function removing all listeners
 */
export default function dragRotate(element: HTMLElement, opt: DragRotateOptions): () => void {
  const threshold = opt.threshold ?? 10;

  const duration = opt.duration ?? 400;

  let pointerId: number | null = null;

  let turning = false;

  let startX = 0;
  let startY = 0;

  // centre of the element on the screen (it doesn't move when the element turns)
  let centerX = 0;
  let centerY = 0;

  // angle of the element and of the finger (seen from the centre) when the finger went down
  let baseAngle = 0;
  let startPointerAngle = 0;

  let angle = 0;

  // true right after a turn: the click which browser fires after it should not count as a tap
  let suppressClick = false;

  let cleanupTimer: ReturnType<typeof setTimeout> | undefined;

  const pointerAngle = (e: PointerEvent) => (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI;

  const down = (e: PointerEvent) => {
    if (pointerId !== null || !opt.enabled()) {
      return;
    }

    if (e.target instanceof Element && e.target.closest(opt.ignore)) {
      return;
    }

    const rect = element.getBoundingClientRect();

    centerX = rect.left + rect.width / 2;
    centerY = rect.top + rect.height / 2;

    pointerId = e.pointerId;

    turning = false;

    startX = e.clientX;
    startY = e.clientY;

    baseAngle = opt.getAngle();

    startPointerAngle = pointerAngle(e);

    angle = baseAngle;
  };

  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) {
      return;
    }

    if (!turning) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) < threshold) {
        return;
      }

      turning = true;

      clearTimeout(cleanupTimer);

      // all next events of this finger come here, also when it leaves the element
      element.setPointerCapture(e.pointerId);

      // follow the finger immediately, no animation
      element.style.transition = "none";

      element.style.userSelect = "none";
    }

    angle = baseAngle + pointerAngle(e) - startPointerAngle;

    element.style.transform = `rotate(${angle}deg)`;
  };

  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) {
      return;
    }

    pointerId = null;

    if (!turning) {
      return;
    }

    turning = false;

    suppressClick = true;

    setTimeout(() => {
      suppressClick = false;
    }, 0);

    const target = snap(angle);

    // the same position written as a number close to the target, to animate the short way (170 -> 180, not -190 -> 180)
    let from = normalize(angle);

    if (target === 180 && from < 0) {
      from += 360;
    }

    element.style.transform = `rotate(${from}deg)`;

    // make the browser notice the position above before the animation is switched on
    void element.offsetWidth;

    element.style.transition = `transform ${duration}ms ease`;

    element.style.transform = `rotate(${target}deg)`;

    opt.onSnap(target);

    // after the animation css decides about the position again
    cleanupTimer = setTimeout(() => {
      element.style.transition = "";
      element.style.transform = "";
      element.style.userSelect = "";
    }, duration + 50);
  };

  const click = (e: Event) => {
    if (suppressClick) {
      e.stopPropagation();

      e.preventDefault();
    }
  };

  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", up);
  // capture: before the handlers of the things inside
  element.addEventListener("click", click, true);

  return () => {
    clearTimeout(cleanupTimer);

    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", up);
    element.removeEventListener("pointercancel", up);
    element.removeEventListener("click", click, true);
  };
}
