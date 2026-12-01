/**
 * Exposes the game as global function window.rubiks(element, options)
 * for pages which don't want to import it as a module
 */
import rubiks from "./libs/mounter.ts";

{
  const noconflict = window.rubiks;

  window.rubiks = Object.assign(rubiks, {
    noconflict: function () {
      window.rubiks = noconflict;
      return rubiks;
    },
  });
}
