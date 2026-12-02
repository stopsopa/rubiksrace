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
  account: {
    // Signing in and keeping the leaderboard in the account is the only bundled part of the game (firebase + react,
    // see pages/rubiksrace/leaderboard.entry.tsx). It is big, so it is loaded only when the player wants to sign in.
    signIn: async (element, local) => {
      // relative to the html page (this file can live in src/ or in src/<version>/, see .github/version_assets.sh)
      const url = new URL("../build/leaderboard.entry.bundle.js", document.baseURI);

      // the same version of the bundle as of this file: the name of the directory this file is in
      url.searchParams.set("v", new URL(import.meta.url).pathname.split("/").at(-2) ?? "");

      const bundle = (await import(url.href)) as { default: (element: HTMLElement, local: () => unknown[]) => void };

      bundle.default(element, local);
    },
  },
  stateSet: (key, value) => localStorage.setItem(`rubiks_race_${key}`, value),
  stateGet: (key) => localStorage.getItem(`rubiks_race_${key}`),
});

// "Fork me on GitHub" ribbon of this page (src/game.html): shown only while the menu of the game is open,
// always in the top right corner of the screen.
// Everything outside of an open dialog can't be clicked, so the ribbon has to live inside of the dialog of the menu.
// But the dialog is turned and animated with "transform", and an element with "transform" becomes the reference point
// for everything "position: fixed" inside of it: the ribbon was jumping between the corner of the screen and the corner
// of the menu. That's why it is a popover: a popover is drawn in the top layer of the page, positioned against
// the screen, whatever its parents do. It is shown and hidden together with the dialog
// (css in game.html hides it also when the dialog presents the winner).
{
  const original = document.querySelector<HTMLElement>("body > github-ribbon");

  const dialog = document.querySelector<HTMLDialogElement>(".rubiks dialog");

  if (original && dialog) {
    // a copy, not the element itself: the component of the ribbon can't be moved (it sets itself up
    // every time it is put into a document, and fails the second time)
    const ribbon = original.cloneNode(true) as HTMLElement;

    // manual: opened and closed only by the code below, not by Esc or a click somewhere else
    ribbon.setAttribute("popover", "manual");

    dialog.appendChild(ribbon);

    original.remove();

    const sync = () => {
      try {
        // after the dialog: what is shown later is drawn above
        if (dialog.open) {
          ribbon.showPopover();
        } else {
          ribbon.hidePopover();
        }
      } catch {
        // already shown / hidden, or a browser without popovers (then the ribbon is simply never visible)
      }
    };

    // the dialog is opened and closed in many places (button, Esc, win...): the attribute "open" tells about all of them
    new MutationObserver(sync).observe(dialog, { attributes: true, attributeFilter: ["open"] });

    sync();
  }
}

// Service worker (src/sw.ts): keeps the files of the game in the browser, so it starts also without the network,
// and makes the game installable as an app. See "Installable app" in README.md.
// Always src/sw.js, next to the html page: this file can live in src/<version>/ (see .github/version_assets.sh),
// the worker can't, the browser checks that one url for updates.
// After the page is loaded: the first visit should not share the network with it
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(new URL("./sw.js", document.baseURI)).catch((e) => {
      // the game works without it (http without localhost, private mode of some browsers...)
      console.log("rubiks-mount.entry.ts: service worker not registered", e);
    });
  });
}

// from: https://stackoverflow.com/a/52201924
"gesturestart gesturechange gestureend".split(" ").forEach((n) => {
  document.addEventListener(n, function (e) {
    e.preventDefault();
    document.body.style.zoom = "0.99";
  });
});
