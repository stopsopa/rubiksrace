function isElement(obj: unknown): obj is HTMLElement {
  return obj instanceof HTMLElement;
}

export default isElement;
