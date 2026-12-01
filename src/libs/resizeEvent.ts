import debounce from "./debounce.ts";

/**
 * Calls event() every time the size of the element changes (also when the window is resized or the device rotated,
 * as long as the size of the element depends on it) and once at the start.
 *
 * Returned internalEvent() triggers it manually (when the layout has to be recalculated for other reason).
 */
export default function resizeEvent(element: HTMLElement, event: () => void) {
  const internalEvent = debounce(() => {
    window.requestAnimationFrame(() => event());
  }, 5);

  const observer = new ResizeObserver(() => internalEvent());
  observer.observe(element);

  internalEvent();

  return {
    internalEvent,
    unmountEvent: () => {
      observer.disconnect();
    },
  };
}
