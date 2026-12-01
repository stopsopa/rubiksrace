import thFactory from "./thFactory.ts";

const th = thFactory("q.ts");

/**
 * querySelector which throws instead of returning null
 */
export default function q<T extends HTMLElement = HTMLElement>(parent: ParentNode, selector: string): T {
  const found = parent.querySelector<T>(selector);

  if (!found) {
    throw th(`element not found by selector >${selector}<`);
  }

  return found;
}
