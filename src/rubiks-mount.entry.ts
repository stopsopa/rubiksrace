import rubiks from "./libs/mounter.ts";

import giphyRandom from "./libs/giphyRandom.ts";

const GIPHY_API_KEY = env("GIPHY_API_KEY");

if (!GIPHY_API_KEY) {
  throw new Error(`rubiks-mount.entry.ts error: GIPHY_API_KEY not defined`);
}

async function getImage(imagebox: HTMLElement) {
  imagebox.innerHTML = "";

  const src = await giphyRandom(GIPHY_API_KEY!, "you win meme");

  const img = document.createElement("img");

  img.src = src;

  imagebox.appendChild(img);
}

window.instance = rubiks(document.querySelector<HTMLElement>(".rubiks"), {
  getImage,
  stateSet: (key, value) => localStorage.setItem(`rubiks_race_${key}`, value),
  stateGet: (key) => localStorage.getItem(`rubiks_race_${key}`),
});

console.log("window.instance", window.instance);

// from: https://stackoverflow.com/a/52201924
"gesturestart gesturechange gestureend".split(" ").forEach((n) => {
  document.addEventListener(n, function (e) {
    e.preventDefault();
    document.body.style.zoom = "0.99";
  });
});
