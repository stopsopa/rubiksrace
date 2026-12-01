import rubiks from "./libs/mounter.ts";

import giphyRandom from "./libs/giphyRandom.ts";

import { getTrimmedThrow } from "./vendor/envprocessor.js";

// env vars exposed to the browser: build/preprocessed.js loaded in html before this file, see "envprocessor" in README.md
const GIPHY_API_KEY = getTrimmedThrow("GIPHY_API_KEY");

// image from the repository, used when giphy is not available (no network, limit of the api key exceeded...)
const FALLBACK = new URL("./img/youwin.jpg", import.meta.url).href;

// url of the image for the next win, requested in advance to have it ready the moment somebody wins
let next: Promise<string> | undefined;

function preload() {
  next = giphyRandom(GIPHY_API_KEY, "you win meme")
    .then((url) => {
      new Image().src = url; // warm up the browser cache

      return url;
    })
    .catch(() => FALLBACK);
}

preload();

async function getImage(imagebox: HTMLElement) {
  imagebox.innerHTML = "";

  const img = document.createElement("img");

  // giphy answered with the url, but the image itself can't be loaded
  img.onerror = () => {
    img.onerror = null;

    img.src = FALLBACK;
  };

  img.src = (await next) ?? FALLBACK;

  imagebox.appendChild(img);

  preload(); // for the next round
}

window.instance = rubiks(document.querySelector<HTMLElement>(".rubiks"), {
  getImage,
  stateSet: (key, value) => localStorage.setItem(`rubiks_race_${key}`, value),
  stateGet: (key) => localStorage.getItem(`rubiks_race_${key}`),
});

// from: https://stackoverflow.com/a/52201924
"gesturestart gesturechange gestureend".split(" ").forEach((n) => {
  document.addEventListener(n, function (e) {
    e.preventDefault();
    document.body.style.zoom = "0.99";
  });
});
