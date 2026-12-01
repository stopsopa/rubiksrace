// https://www.kirilv.com/canvas-confetti/
// file ../vendor/canvas-confetti.js is copied from node_modules by "pnpm run vendor"
import confetti from "../vendor/canvas-confetti.js";

window.confetti = confetti;

const cls = `rubiks-race-canvas-180`;

function effect() {
  confetti({
    particleCount: 100,
    spread: 70,
    origin: { y: 0.6 },
  });
}

export default class Confetti {
  up() {
    document.body.classList.remove(cls);
    effect();
  }

  down() {
    document.body.classList.add(cls);
    effect();
  }
}
