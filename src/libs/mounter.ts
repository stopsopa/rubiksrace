import log from "./log.ts";

import isElement from "./isElement.ts";

import Rubiks, { type RubiksOptions } from "./Rubiks.ts";

import thFactory from "./thFactory.ts";

const th = thFactory("mounter.ts");

type Mounted = {
  element: HTMLElement;
  unmount: () => void;
};

let mountedDomElements: Mounted[] = [];

/**
 * This layer is here for few things
 * - to prevent double mounting component on the same DOM element
 * - to trigger unmount functionality only on mounted element
 */
function mounter(element: HTMLElement | null, opt?: Partial<RubiksOptions>): Rubiks {
  if (!isElement(element)) {
    throw th(`element is not DOM element`);
  }

  if (mountedDomElements.find((e) => e.element === element)) {
    throw th(`element already mounted`);
  }

  const instance = new Rubiks(element, opt);

  function unmount() {
    log("unmount", element);

    instance.unmount();

    mountedDomElements = mountedDomElements.filter((x) => x.element !== element);
  }

  mountedDomElements.push({
    element,
    unmount,
  });

  return instance;
}

mounter.unmount = (element: HTMLElement) => {
  const found = mountedDomElements.find((e) => e.element === element);

  if (found) {
    found.unmount();
  }
};

export default mounter;
