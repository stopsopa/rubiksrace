class SoundsRandom {
  list: string[];
  length: number;
  preloadedRandom: string = "";
  preloadedNext: number = -1;
  preloadedCache: Record<string, Promise<Response>> = {};

  constructor(list: string[]) {
    this.list = list;
    this.length = list.length;

    this.randomPreload();
    this.nextPreload();
  }

  nextPreload() {
    this.preloadedNext += 1;
    if (!this.list[this.preloadedNext]) {
      this.preloadedNext = 0;
    }
    this._preaload(this.list[this.preloadedNext]);
  }

  randomPreload() {
    this.preloadedRandom = getRandom(this.list);
    this._preaload(this.preloadedRandom);
  }

  randomPlay() {
    const audio = new Audio(this.preloadedRandom);
    audio.play();
    this.randomPreload();
  }

  nextPlay() {
    const audio = new Audio(this.list[this.preloadedNext]);
    audio.play();
    this.nextPreload();
  }

  _preaload(url: string) {
    if (!this.preloadedCache[url]) {
      this.preloadedCache[url] = fetch(url);
    }
  }
}

function getRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export default SoundsRandom;
