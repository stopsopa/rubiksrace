/**
 * Picture of the cracked crust used by the lava look of the tiles, drawn ONCE into an ordinary bitmap
 * when the style is picked.
 *
 * In style.css (next to this file) the crust is defined as svg with a filter (feTurbulence). It needs no file,
 * but it is not a picture: the browser calculates the filter again every time it draws a tile with it.
 * A bitmap is calculated once, and drawing it later is a plain copy.
 * (the same trick as in ../ceramic/texture.ts)
 *
 * How it is connected: the css uses  var(--lava-crust, var(--lava-crust-svg))  as the mask of the crust.
 * This function sets --lava-crust to the bitmap. If anything fails (or before it is ready) the variable
 * is not set and the css simply keeps using the svg: a bit slower, but it looks the same.
 */

// the css variable with the svg, and the one which gets the bitmap
const SOURCE = "--lava-crust-svg";

const TARGET = "--lava-crust";

// the bitmap is stretched over tiles of any size (see mask-size in style.css: a tile shows about a half of its side),
// so it has to be big enough to keep the edges of the cracks sharp on a big tile on a dense screen. px of the side
const SIZE = 1024;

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

    image.onerror = () => reject(new Error("crust.ts error: svg of the crust can't be loaded as an image"));

    image.src = url;
  });
}

async function toBitmapUrl(svgUrl: string, size: number): Promise<string> {
  const image = await load(svgUrl);

  const canvas = document.createElement("canvas");

  canvas.width = canvas.height = size;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("crust.ts error: canvas is not available");
  }

  ctx.drawImage(image, 0, 0, size, size);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

  if (!blob) {
    throw new Error("crust.ts error: bitmap can't be created");
  }

  return URL.createObjectURL(blob);
}

/**
 * @param element - element with the css of the game (.rubiks): the svg is read from its css variable
 *                  and the bitmap is set on it
 * @returns true when the bitmap is in use, false when the css stays with the svg
 */
export default async function crust(element: HTMLElement): Promise<boolean> {
  try {
    const svgUrl = urlFromCss(window.getComputedStyle(element).getPropertyValue(SOURCE));

    if (!svgUrl) {
      throw new Error(`crust.ts error: css variable ${SOURCE} is not defined`);
    }

    element.style.setProperty(TARGET, `url("${await toBitmapUrl(svgUrl, SIZE)}")`);

    return true;
  } catch (e) {
    console.log("crust.ts: staying with the svg crust", e);

    return false;
  }
}
