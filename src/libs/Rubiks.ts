import thFactory from "./thFactory.ts";

import Matrix, { type Cell } from "./Matrix.ts";

import resizeEvent from "./resizeEvent.ts";

import Modal from "./Modal.ts";

import Confetti from "./Confetti.ts";

import compare from "./compare.ts";

import SoundsRandom from "./SoundsRandom.ts";

import SoundsSet from "./SoundsSet.ts";

import softTap from "./softTap.ts";

import q from "./q.ts";

const th = thFactory("Rubiks.ts");

export type RubiksOptions = {
  html: string;
  // should put an image celebrating the win in the given element
  getImage: (imagebox: HTMLElement) => Promise<void> | void;
  // persistent state (mode, names of the players)
  stateGet: (key: string) => string | null | undefined;
  stateSet: (key: string, value: string) => void;
};

// recorded sounds available for the move of a tile, only the one chosen in MOVE_SOUND is downloaded
// all of them are quite loud and distinct, see MOVE_VOLUME
const clickSounds = {
  "pop-pff": "https://stopsopa.github.io/sounds/click/pop-low.wav",
  "pop-funny": "https://stopsopa.github.io/sounds/click/mixkit-electric-pop-2365.wav",
  pop: "https://stopsopa.github.io/sounds/click/QKTA234-pop.mp3",
  "pop-high": "https://stopsopa.github.io/sounds/click/pop-high.wav",
  arcade1: "https://stopsopa.github.io/sounds/click/index.wav",
  arcade2: "https://stopsopa.github.io/sounds/click/506288-SBsfi2-Simple_Arcade_Select_002.mp3",
  pruiii: "https://stopsopa.github.io/sounds/click/pruiii.wav",
};

// played every time a tile (or a row of tiles) moves:
//   "soft"                - discreet generated sound, see softTap.ts
//   any key of clickSounds - recorded sound
//   null                  - silence
const MOVE_SOUND = "soft" as "soft" | keyof typeof clickSounds | null;

// 0 (silence) to 1 (full volume)
const MOVE_VOLUME = 0.15;

// each player hears own moves in a different pitch: 1 = original sound, higher number = higher sound
// 1.5 is a musical fifth: clearly different, and the two sound good together when both players tap at once
const MOVE_PITCH = {
  player1: 1,
  player2: 1.5,
};

type DialogBlock = "opt" | "win";

const dialogBlocks: DialogBlock[] = ["opt", "win"];

class Rubiks {
  opt: RubiksOptions;
  parent: HTMLElement;
  player1: string;
  player2: string;
  rows: number;
  confetti: Confetti;
  soundWin: SoundsRandom;
  soundAction: SoundsSet<keyof typeof clickSounds>;
  modalOptions!: Modal;
  // board of player 2 (top), pattern (mid), board of player 1 (bot)
  mt!: Matrix;
  mm!: Matrix;
  mb!: Matrix;
  resizeEvent?: () => void;
  unmountResize?: () => void;
  unmountEvents?: (() => void)[];
  // true from the moment somebody won until the next shuffle: nobody can win (again) in a finished round
  finished: boolean = false;

  constructor(parent: HTMLElement, opt?: Partial<RubiksOptions>) {
    this.opt = {
      html: `<div class="top">
    <div>
      <div></div>
    </div>
  </div>
  <div class="topstat"></div>
  <div class="mid">
    <div>
      <div></div>
    </div>
  </div>
  <div class="botstat">
    <button type="button" data-function="options" aria-label="Menu">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z" /></svg>
    </button>
  </div>
  <div class="bot">
    <div>
      <div></div>
    </div>
  </div>
  <dialog data-function="options">
    <!-- styled with css/gcp-css.css: order of elements inside *-wrapper matters, see comment in that file -->
    <form class="gcp-css" method="dialog">
      <div class="opt">
        <h2>Mode</h2>
        <div class="radio-wrapper">
          <input type="radio" id="rubiks-mode-single" name="mode" value="single" />
          <label for="rubiks-mode-single">Single player</label>

          <input type="radio" id="rubiks-mode-double" name="mode" value="double" />
          <label for="rubiks-mode-double">Two players</label>
          <div class="helper-text">Sitting on the opposite sides of the screen.</div>
        </div>
        <div class="players">
          <h2>Players</h2>
          <div class="input-wrapper">
            <input type="text" id="rubiks-player1" class="name" name="player1" placeholder=" " autocomplete="off" />
            <label for="rubiks-player1">Player 1</label>
          </div>
          <div class="input-wrapper">
            <input type="text" id="rubiks-player2" class="name" name="player2" placeholder=" " autocomplete="off" />
            <label for="rubiks-player2">Player 2</label>
          </div>
        </div>
      </div>
      <div class="win">
        <div class="image"></div>
        <div class="text"></div>
      </div>
      <div class="actions">
        <button type="button" class="secondary" data-function="close">Close</button>
        <button type="button" data-function="shuffle">Shuffle</button>
      </div>
    </form>
  </dialog>`,
      getImage: async (imagebox) => {
        imagebox.innerHTML = "";
        const img = document.createElement("img");
        img.src = new URL("../img/youwin.jpg", import.meta.url).href;
        imagebox.appendChild(img);
      },
      stateGet: () => undefined,
      stateSet: () => {},
      ...opt,
    };

    this.player1 = this.opt.stateGet("player1") || "";
    this.player2 = this.opt.stateGet("player2") || "";

    parent.innerHTML = this.opt.html;

    this.parent = parent;

    if (this.opt.stateGet("mode") === "one") {
      this.parent.classList.add("single");
    } else {
      this.parent.classList.remove("single");
    }

    this.rows = 5;

    this.confetti = new Confetti();

    this.soundWin = new SoundsRandom([
      "https://stopsopa.github.io/sounds/win/ES_Kids_Hooray.mp3",
      "https://stopsopa.github.io/sounds/win/biiiii.wav",
      "https://stopsopa.github.io/sounds/win/ES_Children_Voice_Clip_5.mp3",
      "https://stopsopa.github.io/sounds/win/ES_Kids_Boo.mp3",
      "https://stopsopa.github.io/sounds/win/hiya-win.wav",
      "https://stopsopa.github.io/sounds/win/ES_Human_Voice_Clip_165.mp3",
      "https://stopsopa.github.io/sounds/win/gibberish-talk.wav",
      "https://stopsopa.github.io/sounds/win/ES_Kids_Yeah_1.mp3",
      "https://stopsopa.github.io/sounds/win/ES_Human_Voice_Clip_190.mp3",
      "https://stopsopa.github.io/sounds/win/ahooo.wav",
      "https://stopsopa.github.io/sounds/win/animals-win-group.wav",
      "https://stopsopa.github.io/sounds/win/hiya-2259.wav",
    ]);

    this.soundAction = new SoundsSet(clickSounds);

    if (MOVE_SOUND !== null && MOVE_SOUND !== "soft") {
      this.soundAction.preload(MOVE_SOUND);
    }

    this.init();
  }

  init() {
    this.unmount();

    const unmountEvents: (() => void)[] = [];

    this.unmountEvents = unmountEvents;

    // new round
    this.finished = false;

    this.parent.classList.add("rubiks");

    const dialog = q<HTMLDialogElement>(this.parent, `dialog[data-function="options"]`);

    this.modalOptions = new Modal(dialog);

    // dialog presenting the winner can be left only with the "Shuffle" button, not with Esc
    {
      const cancel = (e: Event) => {
        if (this.finished) {
          e.preventDefault();
        }
      };
      // browsers let the second Esc in a row through (cancel event is then not cancelable): open it again
      const close = () => {
        if (this.finished) {
          dialog.showModal();
        }
      };
      dialog.addEventListener("cancel", cancel);
      dialog.addEventListener("close", close);
      unmountEvents.push(() => {
        dialog.removeEventListener("cancel", cancel);
        dialog.removeEventListener("close", close);
      });
    }

    this.mt = new Matrix("top", q(this.parent, ".top"), this.rows, false, () => {
      this.moveSound("player2");

      this.checkPlayer2();
    });

    this.mm = new Matrix("mid", q(this.parent, ".mid"), this.rows - 2, true);

    this.mb = new Matrix("bot", q(this.parent, ".bot"), this.rows, false, () => {
      this.moveSound("player1");

      this.checkPlayer1();
    });

    const { internalEvent, unmountEvent } = resizeEvent(this.parent, () => this.layout());

    this.resizeEvent = internalEvent;

    this.unmountResize = unmountEvent;

    // keybindings - only with ?debug in the url (see "Debug mode" in README.md)
    //   1 - announce win of player 1
    //   2 - announce win of player 2
    if (new URLSearchParams(window.location.search).has("debug")) {
      const event = (e: KeyboardEvent) => {
        // typing "1" or "2" in the name of the player is not a shortcut
        if (e.target instanceof HTMLInputElement) {
          return;
        }
        switch (e.key) {
          case "1":
            this.checkPlayer1(true);
            break;
          case "2":
            this.checkPlayer2(true);
            break;
        }
      };
      document.addEventListener("keydown", event);
      unmountEvents.push(() => {
        document.removeEventListener("keydown", event);
      });
    }

    // all below is done using event delegation on the parent element

    {
      const event = (e: Event) => {
        const target = e.target as HTMLElement;

        if (target.matches(`input[type="radio"][name="mode"]`)) {
          const single = (target as HTMLInputElement).value === "single";

          this.modeSwitch(single);

          this.opt.stateSet("mode", single ? "one" : "two");

          return;
        }

        // closest(): click lands on the svg icon inside the button
        if (target.closest(`button[data-function="options"]`)) {
          this.optionsOpen("opt");

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="close"]`)) {
          this.optionsClose();

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="shuffle"]`)) {
          this.init();

          this.optionsClose();
        }
      };
      this.parent.addEventListener("click", event);
      unmountEvents.push(() => {
        this.parent.removeEventListener("click", event);
      });
    }

    {
      const event = (e: Event) => {
        const target = e.target as HTMLInputElement;

        if (target.matches(`.name`)) {
          const prop = target.getAttribute("name");

          if (prop === "player1" || prop === "player2") {
            this[prop] = target.value;

            this.opt.stateSet(prop, target.value);
          }
        }
      };
      this.parent.addEventListener("input", event);
      unmountEvents.push(() => {
        this.parent.removeEventListener("input", event);
      });
    }
  }

  moveSound(player: keyof typeof MOVE_PITCH) {
    if (MOVE_SOUND === null) {
      return;
    }

    const pitch = MOVE_PITCH[player];

    if (MOVE_SOUND === "soft") {
      softTap(MOVE_VOLUME, pitch);

      return;
    }

    this.soundAction.play(MOVE_SOUND, MOVE_VOLUME, pitch);
  }

  /**
   * Decides how big the boards and the pattern are, to fill the screen as much as possible:
   *   two players:   board, pattern, board   stacked one under another
   *   single player: pattern, board
   * Pattern sticks to the boards (only small gap), what is left of the height is split equally above and below.
   */
  layout() {
    const style = window.getComputedStyle(this.parent);

    const width = this.parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);

    const height = this.parent.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);

    // space between the pattern and a board, defined in Rubiks.css
    const gap = parseFloat(style.getPropertyValue("--section-gap")) || 0;

    let board: number;

    let pattern: number;

    if (this.modeIsSingle()) {
      // pattern takes 2/7 of the height, board 5/7 ...
      board = Math.min(width, Math.floor(((height - gap) * 5) / 7));

      // ... but when the board is limited by the width (portrait phone), pattern can use what is left,
      // up to the point where its tiles are as big as tiles of the board
      pattern = Math.min(Math.floor((board * 3) / 5), height - gap - board);
    } else {
      board = Math.min(width, Math.floor(((height - 2 * gap) * 5) / 12));

      pattern = Math.min(Math.floor((board * 3) / 5), height - 2 * gap - 2 * board);
    }

    // menu button lives in the top left corner (8px + 44px + 8px), in two players mode the board can reach there
    this.parent.classList.toggle("menu-aside", !this.modeIsSingle() && (width - board) / 2 < 60);

    this.mt.resize(board);
    this.mm.resize(pattern);
    this.mb.resize(board);
  }

  checkPlayer1(force: boolean = false) {
    if (this.finished) {
      return;
    }

    if (compareElements(this.mm.m, this.mb.m) || force) {
      this.finished = true;

      this.optionsOpen("win");

      this.confetti.up();

      this.soundWin.randomPlay();

      const text = q(this.parent, '[data-function="options"] .win .text');

      // textContent, not innerHTML: name is typed by the user
      if (this.modeIsSingle()) {
        text.textContent = "You win";
      } else {
        text.textContent = `${this.player1 || "Player 1"} wins`;
      }
    }
  }

  checkPlayer2(force: boolean = false) {
    if (this.finished) {
      return;
    }

    if (compareElements(this.mm.m, this.mt.m) || force) {
      this.finished = true;

      this.optionsOpen("win");

      q(this.parent, "dialog").classList.add("rubiks-race-canvas-180");

      this.confetti.down();

      this.soundWin.randomPlay();

      const text = q(this.parent, '[data-function="options"] .win .text');

      text.textContent = `${this.player2 || "Player 2"} wins`;
    }
  }

  showDialogBlock(block: DialogBlock) {
    if (!dialogBlocks.includes(block)) {
      throw th(
        `showDialogBlock() block >${block}< is not on the list of available blocks >${dialogBlocks.join(",")}<`,
      );
    }

    dialogBlocks.forEach((b) => {
      q(this.parent, `.${b}`).style.display = b === block ? "block" : "none";
    });

    q(this.parent, 'dialog [data-function="close"]').style.display = block === "opt" ? "" : "none";
  }

  optionsOpen(block: DialogBlock) {
    q(this.parent, "dialog").classList.remove("rubiks-race-canvas-180");

    this.showDialogBlock(block);

    q<HTMLInputElement>(
      this.parent,
      `input[type="radio"][name="mode"][value="${this.modeIsSingle() ? "single" : "double"}"]`,
    ).checked = true;

    q<HTMLInputElement>(this.parent, '[name="player1"]').value = this.player1;
    q<HTMLInputElement>(this.parent, '[name="player2"]').value = this.player2;

    if (block === "win") {
      this.opt.getImage(q(this.parent, ".win  .image"));
    }

    this.modalOptions.show();
  }

  optionsClose() {
    this.modalOptions.hide();
  }

  unmount(empty: boolean = false) {
    if (typeof this.unmountResize === "function") {
      this.unmountResize();
    }

    if (Array.isArray(this.unmountEvents)) {
      let unmount;
      while ((unmount = this.unmountEvents.shift())) {
        unmount();
      }
    }

    this.mt && this.mt.unmount();
    this.mm && this.mm.unmount();
    this.mb && this.mb.unmount();

    if (empty) {
      this.parent.innerHTML = "";
    }

    this.parent.classList.remove("rubiks");
  }

  modeIsSingle() {
    return this.parent.classList.contains("single");
  }

  modeSwitch(single: boolean = true) {
    this.parent.classList[single ? "add" : "remove"]("single");

    this.resizeEvent?.();
  }

  changeRows(rows: number | string) {
    if (!/^\d+$/.test(String(rows))) {
      throw th(`rows don't match \\d+ regex`);
    }

    const parsed = parseInt(String(rows), 10);

    if (parsed < 5) {
      throw th(`rows shouldn't be smaller than 5`);
    }

    if (parsed > 10) {
      throw th(`rows shouldn't be bigger than 10`);
    }

    if ((parsed + 1) % 2) {
      throw th(`rows should be odd, but it is >${parsed}<`);
    }

    this.rows = parsed;
  }
}

/**
 * Pattern (small) has only tiles, board (big) has tiles and one BLANK
 */
function compareElements(small: Cell[][], big: Cell[][]) {
  return compare(small, big, (a, b) => {
    if (a === 0 || b === 0) {
      return a === b;
    } else {
      return a.getAttribute("class") === b.getAttribute("class");
    }
  });
}

export default Rubiks;
