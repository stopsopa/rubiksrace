/**
 * Pictures of the stone used by the marble look of the tiles (light veins, dark veins, soft clouds),
 * drawn ONCE into ordinary bitmaps when the style is picked. The same idea as ../ceramic/texture.ts.
 *
 * In style.css (next to this file) the pictures are defined as svg with a filter (feTurbulence). It needs no file,
 * but the browser calculates the filter again every time it draws a tile with it.
 * A bitmap is calculated once, and drawing it later is a plain copy.
 *
 * How it is connected: the css uses  var(--marble-light, <the svg>)  and so on.
 * This function sets those variables to the bitmaps. If anything fails (or before it is ready) the variables
 * are not set and the css simply keeps using the svg: a bit slower, but it looks the same.
 */

// bitmaps are stretched to be much bigger than a tile (see background-size in style.css), so they have to be big enough
// to stay sharp on a big tile on a dense screen. px of the side of each bitmap
const SIZES = {
  // thin lines: have to stay crisp
  "--marble-light-svg": 2048,
  "--marble-dark-svg": 2048,
  // soft clouds: nothing sharp in them
  "--marble-clouds-svg": 512,
} as const;

/**
 * "url("data:image/svg+xml,...")" as it comes from css -> the address itself
 */
function urlFromCss(value: string): string | undefined {
  const match = value.trim().match(/^url\((['"]?)(.*)\1\)$/s);

  return match?.[2]?.replace(/\\(.)/g, "$1");
}

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => reject(new Error("veins.ts error: svg of the stone can't be read as an image"));

    image.src = url;
  });
}

async function toBitmapUrl(svgUrl: string, size: number): Promise<string> {
  const image = await load(svgUrl);

  const canvas = document.createElement("canvas");

  canvas.width = canvas.height = size;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("veins.ts error: canvas is not available");
  }

  ctx.drawImage(image, 0, 0, size, size);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

  if (!blob) {
    throw new Error("veins.ts error: bitmap can't be created");
  }

  return URL.createObjectURL(blob);
}

/**
 * @param element - element with the css of the game (.rubiks): the svg is read from its css variables
 *                  and the bitmaps are set on it
 * @returns function which removes the bitmaps again (does nothing when the css stayed with the svg)
 */
export default async function veins(element: HTMLElement): Promise<() => void> {
  const urls: string[] = [];

  try {
    const style = window.getComputedStyle(element);

    const result: [string, string][] = [];

    for (const [source, size] of Object.entries(SIZES)) {
      const svgUrl = urlFromCss(style.getPropertyValue(source));

      if (!svgUrl) {
        throw new Error(`veins.ts error: css variable ${source} is not defined`);
      }

      const url = await toBitmapUrl(svgUrl, size);

      urls.push(url);

      // --marble-light-svg -> --marble-light
      result.push([source.replace(/-svg$/, ""), url]);
    }

    // all or none
    result.forEach(([name, url]) => element.style.setProperty(name, `url("${url}")`));

    return () => {
      result.forEach(([name]) => element.style.removeProperty(name));

      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  } catch (e) {
    console.log("veins.ts: the svg pictures of the stone stay in use", e);

    urls.forEach((url) => URL.revokeObjectURL(url));

    return () => {};
  }
}
