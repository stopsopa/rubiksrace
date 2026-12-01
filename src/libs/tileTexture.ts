/**
 * Pictures of the noise used by the ceramic look of the tiles (tiny black dots and soft darker stains),
 * drawn ONCE into ordinary bitmaps when the game starts.
 *
 * In css (Rubiks.css, "ceramic look") the same noise is defined as svg with a filter (feTurbulence). It needs no file,
 * but it is not a picture: the browser calculates the filter again every time it draws a tile with it, which was
 * the biggest cost left in every move. A bitmap is calculated once, and drawing it later is a plain copy.
 * It works like shipping png files, only without the files: they are made from the same svg already present in the css,
 * so there is one definition of the look.
 *
 * How it is connected: the css uses  var(--tile-specks, <the svg>)  and  var(--tile-stains, <the svg>).
 * This function sets those two variables to the bitmaps. If anything fails (or before it is ready) the variables
 * are not set and the css simply keeps using the svg: slower, but it looks the same.
 */

// bitmaps are stretched over tiles of any size (see background-size in Rubiks.css), so they have to be big enough
// to stay sharp on a big tile on a dense screen. px of the side of each bitmap
const SIZES = {
  // tiny dots: have to stay crisp
  "--tile-specks-svg": 1024,
  // soft stains: nothing sharp in them
  "--tile-stains-svg": 512,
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

    image.onerror = () => reject(new Error("tileTexture.ts error: svg of the noise can't be loaded as an image"));

    image.src = url;
  });
}

async function toBitmapUrl(svgUrl: string, size: number): Promise<string> {
  const image = await load(svgUrl);

  const canvas = document.createElement("canvas");

  canvas.width = canvas.height = size;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("tileTexture.ts error: canvas is not available");
  }

  ctx.drawImage(image, 0, 0, size, size);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

  if (!blob) {
    throw new Error("tileTexture.ts error: bitmap can't be created");
  }

  return URL.createObjectURL(blob);
}

/**
 * @param element - element with the css of the game (.rubiks): the svg is read from its css variables
 *                  and the bitmaps are set on it
 * @returns true when the bitmaps are in use, false when the css stays with the svg
 */
export default async function tileTexture(element: HTMLElement): Promise<boolean> {
  try {
    const style = window.getComputedStyle(element);

    const result: [string, string][] = [];

    for (const [source, size] of Object.entries(SIZES)) {
      const svgUrl = urlFromCss(style.getPropertyValue(source));

      if (!svgUrl) {
        throw new Error(`tileTexture.ts error: css variable ${source} is not defined`);
      }

      // --tile-specks-svg -> --tile-specks
      result.push([source.replace(/-svg$/, ""), await toBitmapUrl(svgUrl, size)]);
    }

    // both or none
    result.forEach(([name, url]) => element.style.setProperty(name, `url("${url}")`));

    return true;
  } catch (e) {
    console.log("tileTexture.ts: staying with the svg noise", e);

    return false;
  }
}
