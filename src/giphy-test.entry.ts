import giphyRandom from "./libs/giphyRandom.ts";

import q from "./libs/q.ts";

const GIPHY_API_KEY = env("GIPHY_API_KEY");

if (!GIPHY_API_KEY) {
  throw new Error(`giphy-test.entry.ts error: GIPHY_API_KEY not defined`);
}

const button = q<HTMLButtonElement>(document, "button");

const box = q(document, "#box");

button.addEventListener("click", async () => {
  button.setAttribute("disabled", "disabled");

  const url = await giphyRandom(GIPHY_API_KEY!, "you won meme");

  box.innerHTML = "";

  const img = document.createElement("img");
  img.src = url;
  box.appendChild(img);

  button.removeAttribute("disabled");
});
