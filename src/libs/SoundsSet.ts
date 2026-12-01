import isObject from "./isObject.ts";

const th = (msg: string) => new Error(`SoundsSet error: ${msg}`);

class SoundsSet {
  list: Record<string, string>;

  constructor(list: Record<string, string>) {
    if (!isObject(list)) {
      throw th(`list is not an object`);
    }

    if (Object.keys(list).length === 0) {
      throw th(`list should have more than 0 elements`);
    }

    this.list = list;

    Object.values(this.list).forEach((url) => fetch(url));
  }

  randomPlay(name: string) {
    const url = this.list[name];

    if (typeof url !== "string") {
      throw th(`found url is not a string`);
    }

    const audio = new Audio(url);
    audio.play();
  }

  get() {
    return this.list;
  }
}

export default SoundsSet;
