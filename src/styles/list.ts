/**
 * List of the styles of the tiles the player can pick in the menu (tab "Settings").
 *
 * Each name is the name of a directory next to this file: src/styles/<name>/ with style.css and index.ts in it
 * (how to write one: README.md). The name is also what the player sees, see label() below.
 * Nothing is loaded from those directories until the player picks the style (loader.ts).
 *
 * The browser can't list directories, that's why the list is written here.
 * list.test.ts checks that it says the same as the directories.
 */
export const styles = [
  // the first one is the default
  "ceramic",
  "glass",
  "marble",
  "metallic",
  "candy",
  "lego-bricks",
  "slime",
  "paper-notes",
  "cyberpunk",
  "lava",
  "steampunk",
  // no decorations at all: the cheapest one to draw, for slow devices
  "plain",
] as const;

export type StyleName = (typeof styles)[number];

export const DEFAULT_STYLE: StyleName = styles[0];

export function isStyleName(name: unknown): name is StyleName {
  return typeof name === "string" && (styles as readonly string[]).includes(name);
}

/**
 * Name for the player, made from the name of the directory: "lego-bricks" -> "Lego bricks"
 */
export function label(name: string): string {
  const text = name.replace(/[-_]+/g, " ").trim();

  return text.charAt(0).toUpperCase() + text.slice(1);
}
