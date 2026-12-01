/**
 * Loads a style of the tiles from its directory: src/styles/<name>/style.css and src/styles/<name>/index.js
 * (transpiled from index.ts). Only when it is needed, so the styles nobody picked cost nothing.
 */
import type { TileStyle } from "./types.ts";

import type { StyleName } from "./list.ts";

const loaded = new Map<StyleName, Promise<TileStyle>>();

function loadCss(name: StyleName): Promise<void> {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");

    link.rel = "stylesheet";

    // relative to this file, wherever the game is served from
    link.href = new URL(`./${name}/style.css`, import.meta.url).href;

    link.dataset.rubiksStyle = name;

    link.onload = () => resolve();

    link.onerror = () => reject(new Error(`styles/loader.ts error: can't load style.css of the style >${name}<`));

    document.head.appendChild(link);
  });
}

/**
 * Every style is loaded once, its css stays on the page (all its rules work only under .rubiks[data-style="<name>"])
 */
export default function loadStyle(name: StyleName): Promise<TileStyle> {
  let promise = loaded.get(name);

  if (!promise) {
    promise = Promise.all([
      loadCss(name),
      import(new URL(`./${name}/index.js`, import.meta.url).href) as Promise<{ default?: TileStyle }>,
    ]).then(([, module]) => module.default ?? {});

    // a failed attempt (no network for a moment) should not block the next one
    promise.catch(() => loaded.delete(name));

    loaded.set(name, promise);
  }

  return promise;
}
