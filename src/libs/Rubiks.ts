import thFactory from "./thFactory.ts";

import Matrix from "./Matrix.ts";

import resizeEvent from "./resizeEvent.ts";

import Modal from "./Modal.ts";

import Confetti from "./Confetti.ts";

import compare from "./compare.ts";

import SoundsRandom from "./SoundsRandom.ts";

import {
  DEFAULT_MOVE_SOUND,
  isMoveSoundName,
  moveSounds,
  playMoveSound,
  prepareMoveSound,
  type MoveSoundName,
} from "./moveSounds.ts";

import easings, { toCss } from "./easings.ts";

import * as leaderboard from "./leaderboard.ts";

import q from "./q.ts";

import type { Direction } from "./click.ts";

import dragRotate from "./dragRotate.ts";

import gamepads from "./gamepads.ts";

import countdown from "./countdown.ts";

import { isIOS, isInstalled, type BeforeInstallPromptEvent } from "./install.ts";
import vibrate, { canVibrate, MOVE as HAPTIC_MOVE, WIN as HAPTIC_WIN } from "./haptics.ts";

import tapSynth, { prepare as prepareSynth, type TapPreset } from "./tapSynth.ts";

import Background from "./Background.ts";

import loadStyle from "../styles/loader.ts";

import { DEFAULT_STYLE, isStyleName, label as styleLabel, styles, type StyleName } from "../styles/list.ts";

import type { TileStyle } from "../styles/types.ts";

import vanillaTabs from "../vendor/vanilla-tabs.ts";

const th = thFactory("Rubiks.ts");

export type RubiksOptions = {
  html: string;
  // should put an image celebrating the win in the given element
  getImage: (imagebox: HTMLElement) => Promise<void> | void;
  // persistent state (mode, names of the players, their sounds, leaderboard)
  stateGet: (key: string) => string | null | undefined;
  stateSet: (key: string, value: string) => void;
  // Optional: account of the player, to keep the leaderboard there instead of only on this device.
  // Without it the tab "Leaderboard" has no "Sign in". The game doesn't know how signing in works:
  // it calls signIn() and then only listens to the events described in AccountState below
  account?: {
    /**
     * Starts signing in (called after a tap on "Sign in", or at the start when the player was signed in the last time)
     *
     * @param element - place in the tab "Leaderboard" where problems with signing in can be shown
     * @param local - returns results stored on this device, to add them to the account
     */
    signIn: (element: HTMLElement, local: () => leaderboard.Result[]) => Promise<void>;
  };
};

/**
 * State of the account, sent to the game in the event "rubiks:account" on window (detail of the CustomEvent).
 * The game sends back: "rubiks:result" (detail: Result, a game was won) and "rubiks:signout". Implementation used by the game: pages/rubiksrace/leaderboard.entry.tsx
 */
export type AccountState = {
  // true when signed in and the results are loaded
  ready: boolean;
  // true while signing in
  loading: boolean;
  // name of the signed in player (email)
  username?: string;
  // results kept in the account, undefined when not ready
  results?: leaderboard.Result[];
};

// volume of the sound of the move (sets of sounds are defined in moveSounds.ts, each player picks one in the menu)
// 0 (silence) to 1 (full volume)
const MOVE_VOLUME = 0.15;

// each player hears own moves in a different pitch: 1 = original sound, higher number = higher sound
// 1.5 is a musical fifth: clearly different, and the two sound good together when both players tap at once
const MOVE_PITCH = {
  player1: 1,
  player2: 1.5,
};

// how the tiles move to their new place after a tap: the curve (one of easings.ts) and how long it takes.
// Both are picked in the menu
const DEFAULT_EASING = "easeOutCubic";

const DURATIONS: Record<string, { label: string; seconds: number }> = {
  instant: { label: "Instant (no animation)", seconds: 0 },
  veryfast: { label: "Very fast", seconds: 0.06 },
  fast: { label: "Fast", seconds: 0.15 },
  normal: { label: "Normal", seconds: 0.3 },
  slow: { label: "Slow", seconds: 0.5 },
  veryslow: { label: "Very slow", seconds: 0.9 },
};

const DEFAULT_DURATION = "fast";

// sizes of the board available in the menu: 5 = 5 x 5 with pattern 3 x 3 (the classic game)
const SIZES = [5, 7, 9];

const DEFAULT_SIZE = 5;

// single player: how the pattern and the board stand, picked in the menu (tab "Player"):
//   vertical   - pattern above the board
//   horizontal - pattern on the left of the board
//   auto       - nothing picked yet: whichever gives the bigger board (so horizontal on a wide screen)
type View = "auto" | "vertical" | "horizontal";

function isView(value: unknown): value is View {
  return value === "auto" || value === "vertical" || value === "horizontal";
}

type Player = keyof typeof MOVE_PITCH;

// how long (ms) the finished board is left to look at, after its animation and before the dialog presenting the winner
const WIN_PAUSE = 500;

// two players: every round starts with "3, 2, 1, GO", until then the boards are locked and the pattern is hidden.
// ms between the numbers, and how long "GO" stays on the screen (the players can already move then)
const COUNTDOWN_FROM = 3;

const COUNTDOWN_STEP = 800;

const COUNTDOWN_GO = 600;

// beeps of the countdown (generated, see tapSynth.ts): the same short one for every number, a higher and longer one for "GO"
const COUNTDOWN_BEEP: TapPreset = { wave: "sine", from: 660, to: 640, duration: 0.14 };

const COUNTDOWN_BEEP_GO: TapPreset = { wave: "sine", from: 990, to: 960, duration: 0.45 };

// keyboard, only in single player mode: which arrow key slides a tile in which direction
const KEYS: Record<string, Direction> = {
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

const players: Player[] = ["player1", "player2"];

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
  // set of sounds picked by each player, see moveSounds.ts
  sound: Record<Player, MoveSoundName>;
  // current round: when the first move was made and how many moves each player did
  roundStart: number | null = null;
  moves: Record<Player, number> = { player1: 0, player2: 0 };
  modalOptions!: Modal;
  // board of player 2 (top), pattern (mid), board of player 1 (bot)
  mt!: Matrix;
  mm!: Matrix;
  mb!: Matrix;
  resizeEvent?: () => void;
  unmountResize?: () => void;
  unmountEvents?: (() => void)[];
  // how the tiles move to their new place: name of the function from easings.ts and key of DURATIONS
  easing: string = DEFAULT_EASING;
  duration: string = DEFAULT_DURATION;
  // single player: pattern above the board or next to it, see View
  view: View = "auto";
  // account of the player (only when opt.account is given): when ready the leaderboard shows what is kept there
  account: AccountState = { ready: false, loading: false };
  // style of the tiles picked in the menu: name of a directory in src/styles, and what was loaded from it
  styleName: StyleName = DEFAULT_STYLE;
  tileStyle?: TileStyle;
  // what mount() of the current style asked to call when another style is picked
  unmountStyle?: () => void;
  toastTimer?: ReturnType<typeof setTimeout>;
  // Chrome / Edge / Android: the browser offered to install the game, kept for the button in the tab "Install"
  installPrompt?: BeforeInstallPromptEvent;
  // puts the tab "Install" into the menu (with one of the two instructions) or takes it out, see the constructor
  installTab: (how: "ios" | "prompt" | null) => void = () => {};
  // decoration: bricks slowly falling behind the boards
  background: Background;
  // which player the menu / win dialog is turned to: player1 sits at the bottom (dialog as usual),
  // player2 at the top (dialog rotated by 180 degrees). The menu shows the name and the sound of that player
  side: Player = "player1";
  // true from the moment somebody won until the next shuffle: nobody can win (again) in a finished round
  finished: boolean = false;
  // number of the round, grows with every shuffle: lets things which wait (see win()) notice that their round is gone
  round: number = 0;
  // two players: true from the start of a round until "GO" (the boards are locked), see countdownBegin()
  counting: boolean = false;
  // stops the running countdown (it is not running while the menu is open)
  countdownCancel?: () => void;
  countdownGoTimer?: ReturnType<typeof setTimeout>;
  // vibration on a move and after a win (devices which can do it), picked in the menu
  haptics: boolean = true;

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
    <!-- just under the menu button. Hidden where the browser can't do it (iPhone) or does it badly (iPad: there is
         the tab "Install" of the menu instead), icon follows the state: see fullscreenchange -->
    <button type="button" data-function="fullscreen" aria-label="Full screen" aria-pressed="false">
      <svg class="enter" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" /></svg>
      <svg class="exit" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" /></svg>
    </button>
  </div>
  <div class="bot">
    <div>
      <div></div>
    </div>
  </div>
  <dialog data-function="options">
    <!--
      tabs: css/vanilla-tabs.css + src/vendor/vanilla-tabs.ts, buttons and panels are matched by position
      forms: css/gcp-css.css, it is turned on by class "gcp-css" (on each panel, not on the whole form, to not restyle
             buttons of the tabs), order of elements inside *-wrapper matters, see comments in those files
    -->
    <form method="dialog">
      <!-- closes the menu, hidden when the dialog presents the winner (then the only way out is a new game) -->
      <button type="button" class="x" data-function="close" aria-label="Close">×</button>
      <div class="opt">
        <!--
          hint on the edge of the menu which is closer to the other player, its text is upside down on purpose:
          it is written for the player sitting on the opposite side of the screen.
          Not a button: the menu is turned only by dragging (this strip or any empty area of the menu), see dragRotate.ts
        -->
        <div class="rotate only-double">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L8 6l4 4V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z" /></svg>
          <span></span>
        </div>
        <div data-vanilla-tabs>
          <div data-buttons>
            <!-- data-tab: to find a tab in code and css without counting them -->
            <button type="button" class="active" data-tab="rules">Rules</button>
            <button type="button" data-tab="player">Player</button>
            <button type="button" data-tab="settings">Settings</button>
            <button type="button" data-tab="leaderboard">Leaderboard</button>
            <!-- only where the game can be installed as an app and is not installed yet, see "tab Install" in the constructor -->
            <button type="button" data-tab="install">Install</button>
          </div>
          <div data-tabs>
            <div class="gcp-css rules">
              <h2>The goal</h2>
              <p>
                Make the <b>middle of your board</b> look exactly like the <b>small pattern</b>: the same colours in the
                same places. The outer ring of your board doesn't matter.
              </p>
              <h2>How to move</h2>
              <p>
                There is one empty place on the board. Tap a tile in the same row or column as the empty place and it
                slides towards it, together with every tile standing between them. So one tap can move a whole row.
              </p>
              <p>
                On a keyboard: the arrow keys slide the tile standing next to the empty place in that direction
                (<kbd>↑</kbd> moves the tile below it up). Only in single player mode.
              </p>
              <p>
                With game controllers: the d-pad or the left stick do the same. Press any button of a controller to
                connect it. With two players the first connected controller plays the bottom board, the second the top
                one, both at the same time.
              </p>
              <h2>One player</h2>
              <p>Play against the clock. The time starts with your first move, the best times are on the leaderboard.</p>
              <h2>Two players</h2>
              <p>
                Sit on the opposite sides of the screen. Each player has an own board, the pattern in the middle is
                shared. Who assembles it first wins.
              </p>
            </div>
            <div class="gcp-css">
              <h2>Mode</h2>
              <div class="radio-wrapper">
                <input type="radio" id="rubiks-mode-double" name="mode" value="double" />
                <label for="rubiks-mode-double">Two players</label>
                <div class="helper-text">Sitting on the opposite sides of the screen.</div>
              </div>
              <!-- the last one: what belongs only to a single player (the view) shows up right below it -->
              <div class="radio-wrapper">
                <input type="radio" id="rubiks-mode-single" name="mode" value="single" />
                <label for="rubiks-mode-single">Single player</label>
              </div>
              <div class="only-single">
                <h2>View</h2>
                <div class="radio-wrapper">
                  <input type="radio" id="rubiks-view-vertical" name="view" value="vertical" />
                  <label for="rubiks-view-vertical">Vertical</label>

                  <input type="radio" id="rubiks-view-horizontal" name="view" value="horizontal" />
                  <label for="rubiks-view-horizontal">Horizontal</label>
                  <div class="helper-text">
                    Vertical: the pattern above the board. Horizontal: the pattern next to the board, which gives a
                    bigger board on a wide screen.
                  </div>
                </div>
              </div>
              <!-- only fields of the player the menu is turned to are visible, see .for-player1 / .for-player2 in Rubiks.css
                   (a single player is always player 1) -->
              <div>
                <h2>Your name</h2>
                <div class="input-wrapper for-player1">
                  <input type="text" id="rubiks-player1" class="name" name="player1" placeholder=" " autocomplete="off" />
                  <label for="rubiks-player1">Player 1</label>
                </div>
                <div class="input-wrapper for-player2">
                  <input type="text" id="rubiks-player2" class="name" name="player2" placeholder=" " autocomplete="off" />
                  <label for="rubiks-player2">Player 2</label>
                </div>
              </div>
            </div>
            <div class="gcp-css">
              <h2>Board</h2>
              <div class="input-wrapper">
                <select id="rubiks-size" class="size" name="size"></select>
                <label for="rubiks-size">Size of the board</label>
                <div class="helper-text">Changing it starts a new game.</div>
              </div>
              <h2>Movement of the tiles</h2>
              <div class="input-wrapper">
                <select id="rubiks-duration" class="duration" name="duration"></select>
                <label for="rubiks-duration">Duration</label>
                <div class="helper-text">How long a tile travels to its new place after a tap.</div>
              </div>
              <p>
                Easing: how the speed changes on the way. Each picture shows the position of the tile (up) in time (right).
              </p>
              <!-- not a part of gcp-css: own component, buttons are generated in Rubiks.ts from easings.ts -->
              <div class="easings no-gcp-css" role="radiogroup" aria-label="Easing"></div>
              <h2>Look</h2>
              <p>Everything here is only decoration.</p>
              <div class="input-wrapper">
                <select id="rubiks-style" class="style" name="style"></select>
                <label for="rubiks-style">Style of the tiles</label>
                <div class="helper-text">
                  "Plain" is the fastest one, for when the game doesn't move smoothly. On a keyboard the keys
                  <kbd>[</kbd> and <kbd>]</kbd> switch to the previous / next style at any moment.
                </div>
              </div>
              <div class="checkbox-wrapper">
                <input type="checkbox" id="rubiks-background" class="background-switch" />
                <label for="rubiks-background">Animated background</label>
                <div class="helper-text">Bricks slowly drifting behind the boards.</div>
              </div>
              <h2>Sound of your moves</h2>
              <p>Picking a sound plays it, "No sound" turns it off.</p>
              <div class="input-wrapper for-player1">
                <select id="rubiks-sound-player1" class="sound" name="player1"></select>
                <label for="rubiks-sound-player1">Sound of player 1</label>
              </div>
              <div class="input-wrapper for-player2">
                <select id="rubiks-sound-player2" class="sound" name="player2"></select>
                <label for="rubiks-sound-player2">Sound of player 2</label>
                <div class="helper-text">Always a bit higher than the sound of player 1.</div>
              </div>
              <!-- hidden on devices which can't vibrate (iPhone, iPad), see haptics.ts -->
              <div class="haptics">
                <h2>Vibration</h2>
                <div class="checkbox-wrapper">
                  <input type="checkbox" id="rubiks-haptics" class="haptics-switch" />
                  <label for="rubiks-haptics">Vibrate the device</label>
                  <div class="helper-text">
                    A short buzz on every move and a longer one after a win. Only on devices which can vibrate.
                  </div>
                </div>
              </div>
            </div>
            <div class="gcp-css">
              <!-- visible only when the game was given opt.account, filled by renderAccount() -->
              <div class="account" hidden>
                <p class="account-text"></p>
                <button type="button" data-function="signin">Sign in</button>
                <button type="button" class="secondary" data-function="signout">Sign out</button>
                <!-- place for the screen with problems of signing in, drawn by whoever implements opt.account -->
                <div class="account-gate no-gcp-css"></div>
              </div>
              <div class="leaderboard"></div>
            </div>
            <!-- data-how="ios" / "prompt" (set by installTab()) picks which of the two instructions is visible -->
            <div class="gcp-css rules install">
              <h2>Full screen, as an app</h2>
              <p>
                Put the game on the home screen: it opens from its own icon, in <b>full screen</b>, without the bars of
                the browser, and it works offline.
              </p>
              <div class="how-ios">
                <ol>
                  <li>
                    Tap <b>Share</b>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 7.3 7.3l1.4 1.4L11 6.4V15h2V6.4l2.3 2.3 1.4-1.4L12 2.6zM5 11v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9h-2v9H7v-9H5z" /></svg>
                    in the bar of the browser. If it is not there, tap <b>⋯</b> first.
                    No such thing in this browser? Open this page in Safari.
                  </li>
                  <li>Scroll the list down and tap <b>Add to Home Screen</b>.</li>
                  <li>Tap <b>Add</b> in the top right corner.</li>
                  <li>Close the browser and open the game from the new <b>Rubik's Race</b> icon on the home screen.</li>
                </ol>
                <p>
                  The full screen button is not shown on iPhone and iPad: in the browser the system interrupts the game
                  with a warning about typing in full screen. The installed game doesn't have this problem.
                </p>
              </div>
              <div class="how-prompt">
                <p><button type="button" data-function="install">Install</button></p>
                <p>
                  Or open the menu of the browser (<b>⋮</b>) and pick <b>Install app</b> or <b>Add to Home screen</b>.
                  Then open the game from the new <b>Rubik's Race</b> icon.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="win gcp-css">
        <div class="image"></div>
        <div class="text"></div>
        <p class="stats"></p>
      </div>
      <!-- "Close" is the main button of the menu, "Shuffle" starts a new game so it is not the one to hit by accident.
           When the dialog presents the winner "Shuffle" is the only button and becomes the main one (showDialogBlock()) -->
      <div class="actions gcp-css">
        <button type="button" class="secondary" data-function="shuffle">Shuffle</button>
        <button type="button" data-function="close">Close</button>
      </div>
    </form>
  </dialog>
  <!-- two players: "3, 2, 1, GO" before a round. One number for each player, each over own board,
       the top one upside down (for the player on the other side of the screen), see countdownBegin() -->
  <div class="countdown" aria-hidden="true"><span></span><span></span></div>
  <!-- short message in the bottom left corner (name of the style picked with the keys [ and ], hint about installing) -->
  <div class="toast" role="status" aria-live="polite"></div>`,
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

    // movement of the tiles
    {
      const storedEasing = this.opt.stateGet("easing");

      const storedDuration = this.opt.stateGet("duration");

      this.setAnimation(
        typeof storedEasing === "string" && Object.hasOwn(easings, storedEasing) ? storedEasing : DEFAULT_EASING,
        typeof storedDuration === "string" && Object.hasOwn(DURATIONS, storedDuration)
          ? storedDuration
          : DEFAULT_DURATION,
      );

      const select = q<HTMLSelectElement>(this.parent, `select.duration`);

      Object.entries(DURATIONS).forEach(([name, duration]) => {
        const option = document.createElement("option");

        option.value = name;

        option.textContent = duration.label;

        select.appendChild(option);
      });

      this.renderEasings();
    }

    this.renderAccount();

    this.parent.classList.add("rubiks");

    // the menu opens on the tab "Rules" until the player has seen it once, later on the tab "Player"
    // (the html comes with "Rules" marked as active, vanilla-tabs reads the mark when it starts, a few lines below)
    if (this.opt.stateGet("rules") === "seen") {
      q(this.parent, 'dialog [data-tab="rules"]').classList.remove("active");

      q(this.parent, 'dialog [data-tab="player"]').classList.add("active");
    }

    // tab "Install": how to put the game on the home screen, where it opens in full screen.
    // Only where it can be done and is not done yet, everywhere else the tab is taken out of the menu:
    //   iPhone / iPad:           always, by hand (Share -> "Add to Home Screen"): the tab explains how
    //   Chrome / Edge / Android: when the browser says so ("beforeinstallprompt"): the tab has a button for it
    // vanilla-tabs notices a tab added / removed later on its own
    {
      const button = q(this.parent, 'dialog [data-tab="install"]');

      const panel = q(this.parent, "dialog [data-tabs] > .install");

      const buttons = button.parentElement as HTMLElement;

      const panels = panel.parentElement as HTMLElement;

      this.installTab = (how) => {
        if (how) {
          panel.dataset.how = how;

          buttons.appendChild(button);

          panels.appendChild(panel);
        } else {
          button.remove();

          panel.remove();
        }
      };

      const ios = isIOS() && !isInstalled();

      this.installTab(ios ? "ios" : null);

      // once: there is no full screen button on iPhone / iPad (see below), this is where to look instead
      if (ios && this.opt.stateGet("installHint") !== "seen") {
        this.opt.stateSet("installHint", "seen");

        this.toast("Want full screen?\nMenu → Install", 7000);
      }
    }

    // style of the tiles: list in the menu comes from src/styles/list.ts (names of the directories)
    {
      const select = q<HTMLSelectElement>(this.parent, `select.style`);

      styles.forEach((name) => {
        const option = document.createElement("option");

        option.value = name;

        option.textContent = styleLabel(name);

        select.appendChild(option);
      });

      const stored = this.opt.stateGet("style");

      this.setStyle(isStyleName(stored) ? stored : DEFAULT_STYLE);
    }

    this.background = new Background(this.parent);

    // on by default, can be turned off in the menu
    this.background.setEnabled(this.opt.stateGet("background") !== "off");

    // vibration: on by default, can be turned off in the menu (which doesn't show it on devices which can't vibrate)
    this.haptics = this.opt.stateGet("haptics") !== "off";

    q(this.parent, "dialog .haptics").hidden = !canVibrate();

    prepareSynth(COUNTDOWN_BEEP);

    prepareSynth(COUNTDOWN_BEEP_GO);

    // size of the board
    this.rows = DEFAULT_SIZE;

    {
      const stored = parseInt(this.opt.stateGet("size") ?? "", 10);

      if (SIZES.includes(stored)) {
        this.rows = stored;
      }

      const select = q<HTMLSelectElement>(this.parent, `select.size`);

      SIZES.forEach((size) => {
        const option = document.createElement("option");

        option.value = String(size);

        option.textContent = `${size} × ${size}${size === DEFAULT_SIZE ? " (classic)" : ""}`;

        select.appendChild(option);
      });
    }

    // single player: vertical or horizontal view
    {
      const stored = this.opt.stateGet("view");

      if (isView(stored)) {
        this.view = stored;
      }
    }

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

    const storedSound = (player: Player): MoveSoundName => {
      const stored = this.opt.stateGet(`sound_${player}`);

      return isMoveSoundName(stored) ? stored : DEFAULT_MOVE_SOUND;
    };

    this.sound = {
      player1: storedSound("player1"),
      player2: storedSound("player2"),
    };

    players.forEach((player) => {
      prepareMoveSound(this.sound[player]);

      // list of sounds in the menu comes from moveSounds.ts
      const select = q<HTMLSelectElement>(this.parent, `select.sound[name="${player}"]`);

      Object.entries(moveSounds).forEach(([name, sound]) => {
        const option = document.createElement("option");

        option.value = name;

        option.textContent = sound.label;

        select.appendChild(option);
      });
    });

    // handles clicks and keyboard of the tabs in the menu. Safe to call many times (more than one game on the page)
    vanillaTabs.autoenable();

    this.init();

    // the player was signed in the last time: sign in again without asking
    if (this.opt.account && this.opt.stateGet("account") === "on") {
      this.signIn();
    }
  }

  init() {
    this.unmount();

    const unmountEvents: (() => void)[] = [];

    this.unmountEvents = unmountEvents;

    this.background.start();

    // new round
    this.round += 1;

    this.finished = false;

    this.roundStart = null;

    this.moves = { player1: 0, player2: 0 };

    this.parent.classList.add("rubiks");

    const dialog = q<HTMLDialogElement>(this.parent, `dialog[data-function="options"]`);

    this.modalOptions = new Modal(dialog);

    // the menu is turned to the other player with a finger (only by dragging, there is no button for it):
    // it follows the finger and snaps to the closer side
    unmountEvents.push(
      dragRotate(dialog, {
        // only the menu (not the dialog presenting the winner) and only when there is somebody on the other side
        // and not on the tab "Settings": it is full of things to scroll and tap
        enabled: () =>
          !this.finished &&
          !this.modeIsSingle() &&
          !q(this.parent, 'dialog [data-tab="settings"]').classList.contains("active"),
        getAngle: () => (this.side === "player2" ? 180 : 0),
        onSnap: (angle) => this.setSide(angle === 180 ? "player2" : "player1"),
        // fields, buttons and tabs work as usual, dragging can start anywhere else
        ignore: "input, select, textarea, label, a, button, [data-buttons], table, .easings",
      }),
    );

    // account of the player: whoever implements opt.account tells what is going on with this event
    {
      const event = (e: Event) => {
        this.account = (e as CustomEvent<AccountState>).detail;

        // remember to sign in automatically the next time
        if (this.account.ready) {
          this.opt.stateSet("account", "on");
        }

        this.renderAccount();

        this.renderLeaderboard();
      };
      window.addEventListener("rubiks:account", event);
      unmountEvents.push(() => {
        window.removeEventListener("rubiks:account", event);
      });
    }

    // tab "Install" in Chrome / Edge / Android: the browser says when the game can be installed and when it was
    {
      const prompt = (e: Event) => {
        this.installPrompt = e as BeforeInstallPromptEvent;

        this.installTab("prompt");

        q<HTMLButtonElement>(this.parent, 'dialog button[data-function="install"]').hidden = false;
      };

      const installed = () => {
        this.installPrompt = undefined;

        this.installTab(null);
      };

      window.addEventListener("beforeinstallprompt", prompt);
      window.addEventListener("appinstalled", installed);
      unmountEvents.push(() => {
        window.removeEventListener("beforeinstallprompt", prompt);
        window.removeEventListener("appinstalled", installed);
      });
    }

    // full screen: the whole page goes there (not only the game), so the dialogs and the toasts work as usual.
    // It can be left also without the button (Esc, a gesture of the system), so the state is read from the browser
    {
      const button = q<HTMLButtonElement>(this.parent, `button[data-function="fullscreen"]`);

      // the game installed as an app (see "Installable app" in README.md) can be opened by the system in full screen
      // already: then there is nothing to turn on. The same media query matches also after the button did it.
      const app = window.matchMedia("(display-mode: fullscreen)");

      // iPad can do it (iPhone can't at all), but Safari takes quick taps on the tiles for typing on a fake keyboard
      // and stops the game with a warning ("It looks like you are typing while in full screen"), a page can't turn
      // it off. So no button there: full screen comes with installing the game, see the tab "Install" above
      const ios = isIOS();

      const event = () => {
        const on = Boolean(document.fullscreenElement);

        button.hidden = !document.fullscreenEnabled || ios || (!on && app.matches);

        this.parent.classList.toggle("fullscreen", on);

        button.setAttribute("aria-pressed", String(on));

        button.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
      };
      event();
      document.addEventListener("fullscreenchange", event);
      app.addEventListener("change", event);
      unmountEvents.push(() => {
        document.removeEventListener("fullscreenchange", event);
        app.removeEventListener("change", event);
      });
    }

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

    // the countdown doesn't run under the menu: it starts (from the beginning) when the menu is closed,
    // whatever closed it (the buttons, Esc)
    {
      const close = () => {
        if (this.counting) {
          this.countdownRun();
        }
      };
      dialog.addEventListener("close", close);
      unmountEvents.push(() => {
        dialog.removeEventListener("close", close);
      });
    }

    this.mt = new Matrix("top", q(this.parent, ".top"), this.rows, false, () => {
      this.moved("player2");

      this.checkPlayer2();
    });

    this.mm = new Matrix("mid", q(this.parent, ".mid"), this.rows - 2, true);

    this.mb = new Matrix("bot", q(this.parent, ".bot"), this.rows, false, () => {
      this.moved("player1");

      this.checkPlayer1();
    });

    // new tiles in the style picked by the player (nothing to do when it is not loaded yet: setStyle() will do it)
    [this.mt, this.mm, this.mb].forEach((matrix) => matrix.setStyle(this.tileStyle));

    const { internalEvent, unmountEvent } = resizeEvent(this.parent, () => this.layout());

    this.resizeEvent = internalEvent;

    this.unmountResize = unmountEvent;

    // game controllers (pads): d-pad or the left stick slide a tile next to the empty place in that direction.
    // The first connected pad belongs to player 1 (bottom board), the second to player 2 (top board), both can play
    // at the same time. Directions are as seen on the screen for both: players with pads sit in front of the screen.
    // A single player can use any of the pads
    unmountEvents.push(
      gamepads({
        onPush: (pad, direction) => {
          if (!this.canPush()) {
            return;
          }

          if (this.modeIsSingle()) {
            this.mb.push(direction);

            return;
          }

          if (pad === 0) {
            this.mb.push(direction);
          }

          if (pad === 1) {
            this.mt.push(direction);
          }
        },
        onChange: (pad, connected) => {
          const who = pad === 0 ? "player 1 (bottom board)" : pad === 1 ? "player 2 (top board)" : "not used";

          this.toast(connected ? `Controller ${pad + 1} connected  ·  ${who}` : `Controller ${pad + 1} disconnected`);
        },
      }),
    );

    // keybindings:
    //   arrow keys - single player mode only: slide a tile next to the empty place in that direction
    //   [ and ]    - switch to the previous / next style of the tiles (the list from the menu), at any moment
    {
      const event = (e: KeyboardEvent) => {
        // typing a name of the player is not a shortcut
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
          return;
        }

        if (e.ctrlKey || e.metaKey || e.altKey) {
          return;
        }

        // moving the tiles with the arrow keys: one keyboard, so only for a single player
        {
          const direction = Object.hasOwn(KEYS, e.key) ? KEYS[e.key] : undefined;

          if (direction && this.modeIsSingle() && this.canPush()) {
            // arrows should not scroll anything
            e.preventDefault();

            this.mb.push(direction);

            return;
          }
        }

        if (e.key === "[") {
          this.cycleStyle(-1);
        }

        if (e.key === "]") {
          this.cycleStyle(1);
        }
      };
      document.addEventListener("keydown", event);
      unmountEvents.push(() => {
        document.removeEventListener("keydown", event);
      });
    }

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

          // a click on the mode which is already on changes nothing
          if (single === this.modeIsSingle()) {
            return;
          }

          this.modeSwitch(single);

          this.opt.stateSet("mode", single ? "one" : "two");

          return;
        }

        if (target.matches(`input[type="radio"][name="view"]`)) {
          const view = (target as HTMLInputElement).value;

          if (isView(view)) {
            this.view = view;

            this.opt.stateSet("view", view);

            // only moves the pattern, the game goes on
            this.resizeEvent?.();
          }

          return;
        }

        // closest(): click lands on the svg icon inside the button
        {
          const easing = target.closest<HTMLElement>(`dialog .easings button`)?.dataset.easing;

          if (easing && Object.hasOwn(easings, easing)) {
            this.setAnimation(easing, this.duration);

            this.opt.stateSet("easing", easing);

            return;
          }
        }

        if (target.closest(`button[data-function="options"]`)) {
          this.optionsOpen("opt");

          return;
        }

        if (target.closest(`button[data-function="fullscreen"]`)) {
          this.fullscreenToggle();

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="close"]`)) {
          this.optionsClose();

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="shuffle"]`)) {
          this.init();

          this.optionsClose();

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="install"]`)) {
          this.install();

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="signin"]`)) {
          this.signIn();

          return;
        }

        if (target.matches(`dialog[data-function="options"] button[data-function="signout"]`)) {
          // don't sign in automatically the next time
          this.opt.stateSet("account", "off");

          window.dispatchEvent(new CustomEvent("rubiks:signout"));

          return;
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

            // name of the player is used on the handle which rotates the menu
            this.setSide(this.side);
          }
        }
      };
      this.parent.addEventListener("input", event);
      unmountEvents.push(() => {
        this.parent.removeEventListener("input", event);
      });
    }

    {
      const event = (e: Event) => {
        const target = e.target as HTMLSelectElement;

        if (target.matches(`input.background-switch`)) {
          const enabled = (target as unknown as HTMLInputElement).checked;

          this.background.setEnabled(enabled);

          this.opt.stateSet("background", enabled ? "on" : "off");

          return;
        }

        if (target.matches(`input.haptics-switch`)) {
          this.haptics = (target as unknown as HTMLInputElement).checked;

          this.opt.stateSet("haptics", this.haptics ? "on" : "off");

          // let the player feel what was turned on
          this.haptic(HAPTIC_MOVE * 3);

          return;
        }

        if (target.matches(`select.style`)) {
          if (isStyleName(target.value)) {
            this.pickStyle(target.value);
          }

          return;
        }

        if (target.matches(`select.duration`)) {
          if (Object.hasOwn(DURATIONS, target.value)) {
            this.setAnimation(this.easing, target.value);

            this.opt.stateSet("duration", target.value);
          }

          return;
        }

        if (target.matches(`select.size`)) {
          this.changeRows(target.value);

          this.opt.stateSet("size", String(this.rows));

          // new boards and new pattern
          this.init();

          this.renderLeaderboard();

          return;
        }

        if (target.matches(`select.sound`)) {
          const player = target.getAttribute("name");

          if ((player === "player1" || player === "player2") && isMoveSoundName(target.value)) {
            this.sound[player] = target.value;

            this.opt.stateSet(`sound_${player}`, target.value);

            // let the player hear what was picked
            this.moveSound(player);
          }
        }
      };
      this.parent.addEventListener("change", event);
      unmountEvents.push(() => {
        this.parent.removeEventListener("change", event);
      });
    }

    // two players: nobody moves before "GO"
    this.countdownBegin();
  }

  /**
   * Two players: start of a round. The boards are locked and the pattern is hidden, then "3, 2, 1, GO"
   * (a number over each board, a beep with each one) and both players start at the same moment.
   * Under the open menu it waits: the numbers start when the menu is closed, and start again after every visit there.
   * A single player plays against the clock which starts with the first move: no countdown.
   */
  countdownBegin() {
    this.countdownStop();

    if (this.modeIsSingle() || this.finished) {
      return;
    }

    this.counting = true;

    this.mt.locked = true;

    this.mb.locked = true;

    // dims the boards and hides the pattern, see Rubiks.css
    this.parent.classList.add("counting");

    if (!q<HTMLDialogElement>(this.parent, "dialog").open) {
      this.countdownRun();
    }
  }

  /**
   * (Re)starts the numbers of the countdown which was begun with countdownBegin()
   */
  countdownRun() {
    this.countdownCancel?.();

    this.countdownCancel = countdown({
      from: COUNTDOWN_FROM,
      step: COUNTDOWN_STEP,
      onTick: (n) => {
        this.countdownShow(String(n), COUNTDOWN_STEP);

        this.countdownBeep(COUNTDOWN_BEEP);
      },
      onDone: () => {
        this.counting = false;

        this.mt.locked = false;

        this.mb.locked = false;

        this.parent.classList.remove("counting");

        // "GO" stays for a moment over the boards which can already be played
        this.parent.classList.add("go");

        this.countdownShow("GO", COUNTDOWN_GO, true);

        this.countdownBeep(COUNTDOWN_BEEP_GO);

        this.countdownGoTimer = setTimeout(() => this.countdownStop(), COUNTDOWN_GO);
      },
    });
  }

  /**
   * The menu was opened during the countdown: the numbers disappear, the boards stay locked
   */
  countdownPause() {
    this.countdownCancel?.();

    this.countdownShow("", 0);
  }

  /**
   * End of the countdown, whatever state it is in: nothing on the screen, nothing waiting.
   * It doesn't unlock the boards: that is done by "GO", or by whoever stops the countdown earlier
   */
  countdownStop() {
    this.countdownCancel?.();

    this.countdownCancel = undefined;

    clearTimeout(this.countdownGoTimer);

    this.counting = false;

    this.parent.classList.remove("counting", "go");

    this.countdownShow("", 0);
  }

  /**
   * Puts the text in front of both players and animates it: a number pops in and fades before the next one,
   * "GO" grows and disappears. Without the animation for a player who asked the system to reduce motion.
   *
   * @param duration - ms the text is on the screen
   */
  countdownShow(text: string, duration: number, go: boolean = false) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.parent.querySelectorAll<HTMLElement>(":scope > .countdown > span").forEach((span) => {
      span.getAnimations().forEach((animation) => animation.cancel());

      span.textContent = text;

      if (text === "" || reduced) {
        return;
      }

      // "scale", not "transform": the number of the player at the top is turned with "rotate" in Rubiks.css
      span.animate(
        go
          ? [
              { scale: "0.7", opacity: 1 },
              { scale: "1.25", opacity: 1, offset: 0.5 },
              { scale: "1.6", opacity: 0 },
            ]
          : [
              { scale: "1.5", opacity: 0 },
              { scale: "1", opacity: 1, offset: 0.2 },
              { scale: "1", opacity: 1, offset: 0.75 },
              { scale: "0.85", opacity: 0 },
            ],
        { duration, easing: "ease-out", fill: "forwards" },
      );
    });
  }

  /**
   * Beep of the countdown. Silent when both players picked "No sound": somebody wants the game quiet
   */
  countdownBeep(preset: TapPreset) {
    if (players.some((player) => this.sound[player] !== "none")) {
      tapSynth(preset, MOVE_VOLUME * 1.6);
    }
  }

  /**
   * Vibration of the device, when it is turned on in the menu
   */
  haptic(pattern: number | number[]) {
    if (this.haptics) {
      vibrate(pattern);
    }
  }

  /**
   * Changes the way the tiles move to their new place
   *
   * @param easing - name of a function from easings.ts
   * @param duration - key of DURATIONS
   */
  setAnimation(easing: string, duration: string) {
    const fn = easings[easing];

    const time = DURATIONS[duration];

    if (!fn || !time) {
      throw th(`setAnimation() unknown easing >${easing}< or duration >${duration}<`);
    }

    this.easing = easing;

    this.duration = duration;

    // used by the transition of the tiles in Rubiks.css
    this.parent.style.setProperty("--tile-duration", `${time.seconds}s`);

    this.parent.style.setProperty("--tile-easing", toCss(fn));

    // mark the picked one in the menu
    this.parent.querySelectorAll<HTMLElement>("dialog .easings button").forEach((button) => {
      button.setAttribute("aria-checked", String(button.dataset.easing === easing));
    });
  }

  /**
   * Draws the list of easings in the menu: one button for each function from easings.ts,
   * with the curve of the function drawn on a square (time goes right, position of the tile goes up)
   */
  renderEasings() {
    const box = q(this.parent, "dialog .easings");

    box.innerHTML = "";

    const svgns = "http://www.w3.org/2000/svg";

    // the square is 100 x 100, with space above and below for the functions which go beyond the start / the end
    const margin = 40;

    const steps = 48;

    Object.entries(easings).forEach(([name, easing]) => {
      const button = document.createElement("button");

      button.type = "button";

      button.dataset.easing = name;

      button.setAttribute("role", "radio");

      button.setAttribute("aria-checked", String(name === this.easing));

      button.setAttribute("aria-label", name);

      const svg = document.createElementNS(svgns, "svg");

      svg.setAttribute("viewBox", `-6 ${-margin} 112 ${100 + 2 * margin}`);

      svg.setAttribute("aria-hidden", "true");

      const square = document.createElementNS(svgns, "rect");

      square.setAttribute("width", "100");

      square.setAttribute("height", "100");

      const curve = document.createElementNS(svgns, "polyline");

      const points: string[] = [];

      for (let i = 0; i <= steps; i += 1) {
        const x = i / steps;

        // y of svg grows down, position of the tile is drawn up
        points.push(`${(x * 100).toFixed(1)},${(100 - easing(x) * 100).toFixed(1)}`);
      }

      curve.setAttribute("points", points.join(" "));

      svg.appendChild(square);

      svg.appendChild(curve);

      const label = document.createElement("span");

      // "easeInOutSine" -> "InOutSine": the prefix is the same everywhere and there is not much space
      label.textContent = name.replace(/^ease/, "");

      button.appendChild(svg);

      button.appendChild(label);

      box.appendChild(button);
    });
  }

  /**
   * The player picked a style (in the menu or with the keys): remember it, show it, say which one it is
   */
  pickStyle(name: StyleName) {
    this.opt.stateSet("style", name);

    q<HTMLSelectElement>(this.parent, `select.style`).value = name;

    this.toast(`${styleLabel(name)}  ·  ${styles.indexOf(name) + 1} / ${styles.length}`);

    this.setStyle(name);
  }

  /**
   * Next (1) or previous (-1) style from the list, after the last one comes the first
   */
  cycleStyle(step: 1 | -1) {
    const index = (styles.indexOf(this.styleName) + step + styles.length) % styles.length;

    const name = styles[index];

    if (name) {
      this.pickStyle(name);
    }
  }

  /**
   * Button in the tab "Install": opens the installation window of the browser (Chrome / Edge / Android).
   * When the player agrees the browser sends "appinstalled" and the tab disappears (see init())
   */
  async install() {
    const prompt = this.installPrompt;

    if (!prompt) {
      return;
    }

    // the browser allows to use it only once: after a refusal what is left is the menu of the browser,
    // described in the tab just under the button
    this.installPrompt = undefined;

    q<HTMLButtonElement>(this.parent, 'dialog button[data-function="install"]').hidden = true;

    try {
      await prompt.prompt();
    } catch (e) {
      // nothing to do: the description of the other way is still there
    }
  }

  /**
   * Shows a short message in the bottom left corner for a moment
   */
  toast(text: string, ms: number = 1800) {
    const element = q(this.parent, ".toast");

    element.textContent = text;

    element.classList.add("show");

    clearTimeout(this.toastTimer);

    this.toastTimer = setTimeout(() => element.classList.remove("show"), ms);
  }

  /**
   * Changes the style of the tiles: loads it from src/styles/<name>/ (only the first time) and lets it decorate all tiles.
   * Until it is loaded (and when it can't be loaded) the tiles are plain.
   */
  async setStyle(name: StyleName) {
    this.styleName = name;

    let style: TileStyle;

    try {
      style = await loadStyle(name);
    } catch (e) {
      console.log(`Rubiks.ts setStyle() error: style >${name}< can't be loaded`, e);

      return;
    }

    // the player picked something else while this one was loading
    if (this.styleName !== name) {
      return;
    }

    this.unmountStyle?.();

    this.unmountStyle = undefined;

    // css of the style works only under .rubiks[data-style="<name>"]
    this.parent.dataset.style = name;

    try {
      const unmount = await style.mount?.(this.parent);

      if (typeof unmount === "function") {
        this.unmountStyle = unmount;
      }
    } catch (e) {
      console.log(`Rubiks.ts setStyle() error: mount() of the style >${name}< failed`, e);
    }

    this.tileStyle = style;

    [this.mt, this.mm, this.mb].forEach((matrix) => matrix?.setStyle(style));
  }

  /**
   * true when the tiles can be moved with keys / pads: while playing, so not under the menu and not after somebody won
   */
  canPush() {
    return !this.finished && !q<HTMLDialogElement>(this.parent, "dialog").open;
  }

  moveSound(player: Player) {
    playMoveSound(this.sound[player], MOVE_VOLUME, MOVE_PITCH[player]);
  }

  /**
   * Called after every move of a tile (or a row of tiles)
   */
  moved(player: Player) {
    // first thing: nothing should delay the sound
    this.moveSound(player);

    this.haptic(HAPTIC_MOVE);

    // clock of the round starts with the first move of anybody
    if (this.roundStart === null) {
      this.roundStart = Date.now();
    }

    this.moves[player] += 1;
  }

  /**
   * Stores the result of the round which was just won in the leaderboard, returns it.
   * null when there is nothing to store (win forced with debug keys, without playing)
   */
  storeResult(player: Player): leaderboard.Result | null {
    if (this.roundStart === null || this.moves[player] === 0) {
      return null;
    }

    const single = this.modeIsSingle();

    const result: leaderboard.Result = {
      mode: single ? "single" : "double",
      winner: single ? "" : this.playerName(player),
      seconds: Math.round((Date.now() - this.roundStart) / 100) / 10,
      moves: this.moves[player],
      date: new Date().toISOString(),
      size: this.rows,
    };

    // always on this device ...
    const results = leaderboard.add(leaderboard.parse(this.opt.stateGet("leaderboard")), result);

    this.opt.stateSet("leaderboard", leaderboard.serialize(results));

    // ... and in the account when the player is signed in
    if (this.account.ready) {
      this.account.results = leaderboard.add(this.account.results ?? [], result);

      window.dispatchEvent(new CustomEvent("rubiks:result", { detail: result }));
    }

    return result;
  }

  /**
   * Results the leaderboard shows: from the account when the player is signed in, otherwise from this device
   */
  results(): leaderboard.Result[] {
    if (this.account.ready && this.account.results) {
      return this.account.results;
    }

    return leaderboard.parse(this.opt.stateGet("leaderboard"));
  }

  /**
   * Starts signing in to the account, see opt.account
   */
  signIn() {
    const account = this.opt.account;

    if (!account) {
      return;
    }

    this.account = { ready: false, loading: true };

    this.renderAccount();

    account
      .signIn(q(this.parent, "dialog .account-gate"), () => leaderboard.parse(this.opt.stateGet("leaderboard")))
      .catch((e) => {
        // the code of the account could not be even loaded (no network?)
        console.log("Rubiks.ts signIn() error", e);

        this.account = { ready: false, loading: false };

        this.renderAccount("Signing in is not available now, check the connection and try again.");
      });
  }

  /**
   * Draws the part of the tab "Leaderboard" about the account: who is signed in, buttons "Sign in" / "Sign out"
   *
   * @param problem - shown instead of the usual text
   */
  renderAccount(problem?: string) {
    const box = q(this.parent, "dialog .account");

    box.hidden = !this.opt.account;

    const { ready, loading, username } = this.account;

    let text =
      "Results are kept only on this device. Sign in with a google account to keep them in the account and see them on all your devices.";

    if (loading) {
      text = "Signing in...";
    }

    if (ready) {
      text = `Signed in as ${username ?? "?"}. Results are kept in your account.`;
    }

    q(box, ".account-text").textContent = problem ?? text;

    q(box, '[data-function="signin"]').style.display = ready || loading ? "none" : "";

    q(box, '[data-function="signout"]').style.display = ready ? "" : "none";
  }

  playerName(player: Player): string {
    return this[player].trim() || (player === "player1" ? "Player 1" : "Player 2");
  }

  /**
   * Draws the tab "Leaderboard" from what is stored
   */
  renderLeaderboard() {
    const box = q(this.parent, "dialog .leaderboard");

    const results = this.results();

    box.innerHTML = "";

    const section = (title: string, head: string[], rows: string[][], empty: string) => {
      const h2 = document.createElement("h2");

      h2.textContent = title;

      box.appendChild(h2);

      if (rows.length === 0) {
        const p = document.createElement("p");

        p.textContent = empty;

        box.appendChild(p);

        return;
      }

      const table = document.createElement("table");

      const add = (tag: "th" | "td", cells: string[]) => {
        const tr = document.createElement("tr");

        cells.forEach((text) => {
          const cell = document.createElement(tag);

          // textContent: names are typed by the users
          cell.textContent = text;

          tr.appendChild(cell);
        });

        table.appendChild(tr);
      };

      add("th", head);

      rows.forEach((row) => add("td", row));

      box.appendChild(table);
    };

    section(
      "Two players",
      ["#", "Player", "Wins", "Best time"],
      leaderboard.wins(results).map((w, i) => [String(i + 1), w.name, String(w.wins), leaderboard.formatTime(w.best)]),
      "No games yet. Win a game of two players to get here.",
    );

    section(
      `Single player: best times (board ${this.rows} × ${this.rows})`,
      ["#", "Time", "Moves", "Date"],
      leaderboard
        .bestSingle(results, 10, this.rows)
        .map((r, i) => [
          String(i + 1),
          leaderboard.formatTime(r.seconds),
          String(r.moves),
          new Date(r.date).toLocaleDateString(),
        ]),
      "No games on this size of the board yet. Solve the pattern in single player mode to get here.",
    );
  }

  /**
   * Button under the menu button: turns the full screen on and off.
   * Icon and labels are updated by the "fullscreenchange" event, here is only the request
   */
  async fullscreenToggle() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        // hides also the bars of the browser and of the system where it is possible
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      }
    } catch (e) {
      // the browser refused (for example an iframe without the permission)
      this.toast("Full screen is not available here");
    }
  }

  /**
   * Decides how big the boards and the pattern are, to fill the screen as much as possible:
   *   two players:   board, pattern, board   stacked one under another
   *   single player: pattern, board   stacked (vertical view), or one next to another (horizontal view, class
   *                  "side-by-side"): the player picks it in the menu (this.view), until then it is
   *                  whichever gives the bigger board, so one next to another on a wide screen
   * Pattern sticks to the boards (only small gap), what is left of the height is split equally above and below.
   */
  layout() {
    const style = window.getComputedStyle(this.parent);

    // space between the boards and the edges of the screen, and between the pattern and a board (both defined in Rubiks.css)
    const edge = parseFloat(style.getPropertyValue("--edge-padding")) || 0;

    const gap = parseFloat(style.getPropertyValue("--section-gap")) || 0;

    const width = this.parent.clientWidth;

    const fullHeight = this.parent.clientHeight;

    const single = this.modeIsSingle();

    // pattern of this size (relative to the board) has tiles exactly as big as tiles of the board, no reason to go above
    const sameTiles = (this.rows - 2) / this.rows;

    let board: number;

    let pattern: number;

    // single player: pattern next to the board instead of above it
    let sideBySide = false;

    if (single) {
      // one above another (no padding at the top, see .rubiks.single in Rubiks.css):
      // pattern takes 2/7 of the height, board 5/7 ...
      const height = fullHeight - edge;

      board = Math.min(width, Math.floor(((height - gap) * 5) / 7));

      // ... but when the board is limited by the width (portrait phone), pattern can use what is left,
      // up to the point where its tiles are as big as tiles of the board
      pattern = Math.min(Math.floor(board * sameTiles), height - gap - board);

      // one next to another (padding at the top and at the bottom): the same idea, only turned by 90 degrees
      const rowHeight = fullHeight - 2 * edge;

      const rowBoard = Math.min(rowHeight, Math.floor(((width - gap) * 5) / 7));

      // picked in the menu, "auto": next to the board when it gives a bigger board (wide screen)
      if (this.view === "auto" ? rowBoard > board : this.view === "horizontal") {
        sideBySide = true;

        board = rowBoard;

        pattern = Math.min(Math.floor(board * sameTiles), width - gap - board, rowHeight);
      }
    } else {
      const height = fullHeight - 2 * edge;

      board = Math.min(width, Math.floor(((height - 2 * gap) * 5) / 12));

      pattern = Math.min(Math.floor(board * sameTiles), height - 2 * gap - 2 * board);
    }

    this.parent.classList.toggle("side-by-side", sideBySide);

    // menu button lives in the top left corner (8px + 44px + 8px), in two players mode the board can reach there
    const aside = !single && (width - board) / 2 < 60;

    this.parent.classList.toggle("menu-aside", aside);

    // ... and the full screen button, which normally sits under the menu button (2 x 44px + 3 x 8px), doesn't fit
    // next to a low pattern: then it goes to the right of the menu button (a low pattern is also a narrow one)
    this.parent.classList.toggle("menu-row", aside && pattern + gap < 112);

    this.mt.resize(board);
    this.mm.resize(pattern);
    this.mb.resize(board);

    // bricks of the background are made of tiles half the size of the tiles of the boards
    this.background.setTile(this.mb.boxWidth ?? 0);
  }

  checkPlayer1(force: boolean = false) {
    if (!this.finished && (isSolved(this.mm, this.mb) || force)) {
      this.win("player1");
    }
  }

  checkPlayer2(force: boolean = false) {
    if (!this.finished && (isSolved(this.mm, this.mt) || force)) {
      this.win("player2");
    }
  }

  /**
   * Given player has just assembled the pattern (called at the START of the last move). In this order:
   *   1. the round is over at once: the time is stopped, no tile can be moved anymore, nobody else can win
   *   2. the last tile finishes its slide
   *   3. the assembled middle of the board and the pattern pulse once,
   *      with two players the tiles of the other player fall out of the screen at the same time
   *   4. half a second later (WIN_PAUSE) the dialog presenting the winner, with the confetti and the sound
   */
  async win(player: Player) {
    this.finished = true;

    // only when the win is forced with the debug keys: nobody can move during the countdown
    this.countdownStop();

    this.mt.locked = true;

    this.mb.locked = true;

    // now, not after the animations: they should not be counted to the time of the round
    const result = this.storeResult(player);

    // "Shuffle" pressed while waiting below starts a new round: then there is nothing to present anymore
    const round = this.round;

    await new Promise((resolve) => setTimeout(resolve, (DURATIONS[this.duration]?.seconds ?? 0) * 1000));

    if (round !== this.round) {
      return;
    }

    // the board of the other player falls apart, towards that player: the top one up, the bottom one down
    if (!this.modeIsSingle()) {
      if (player === "player1") {
        this.mt.fall(-1);
      } else {
        this.mb.fall(1);
      }
    }

    await Promise.all([(player === "player1" ? this.mb : this.mt).pulse(), this.mm.pulse()]);

    // a moment to look at it
    await new Promise((resolve) => setTimeout(resolve, WIN_PAUSE));

    if (round !== this.round) {
      return;
    }

    // textContent, not innerHTML: name is typed by the user
    q(this.parent, '[data-function="options"] .win .text').textContent = this.modeIsSingle()
      ? "You win"
      : `${this.playerName(player)} wins`;

    this.showStats(result);

    // turned to the winner
    this.optionsOpen("win", player);

    // towards the winner: player 1 sits at the bottom of the screen, player 2 at the top
    if (player === "player1") {
      this.confetti.up();
    } else {
      this.confetti.down();
    }

    this.soundWin.randomPlay();

    this.haptic(HAPTIC_WIN);
  }

  /**
   * Line under the name of the winner: time and number of moves
   */
  showStats(result: leaderboard.Result | null) {
    q(this.parent, "dialog .win .stats").textContent = result
      ? `${leaderboard.formatTime(result.seconds)} · ${result.moves} ${result.moves === 1 ? "move" : "moves"}`
      : "";
  }

  showDialogBlock(block: DialogBlock) {
    if (!dialogBlocks.includes(block)) {
      throw th(`showDialogBlock() block >${block}< is not on the list of available blocks >${dialogBlocks.join(",")}<`);
    }

    dialogBlocks.forEach((b) => {
      q(this.parent, `.${b}`).style.display = b === block ? "block" : "none";
    });

    // for css: the two states of the dialog are laid out differently
    q(this.parent, "dialog").dataset.block = block;

    // both ways of closing (x in the corner, "Close") exist only in the menu
    this.parent.querySelectorAll<HTMLElement>('dialog [data-function="close"]').forEach((button) => {
      button.style.display = block === "opt" ? "" : "none";
    });

    // "Shuffle": in the menu a quiet button next to the main "Close", after a win the only (so the main) one
    q(this.parent, 'dialog [data-function="shuffle"]').classList.toggle("secondary", block === "opt");
  }

  /**
   * Turns the dialog to given player: player1 sits at the bottom of the screen, player2 at the top (rotated by 180 degrees).
   * The menu shows then only the name and the sound of that player.
   */
  setSide(side: Player) {
    // there is nobody on the other side in single player mode
    if (this.modeIsSingle()) {
      side = "player1";
    }

    this.side = side;

    q(this.parent, "dialog").dataset.side = side;

    // text of the hint is addressed to the OTHER player (and drawn upside down, to be readable from there)
    const other: Player = side === "player1" ? "player2" : "player1";

    q(this.parent, "dialog .rotate span").textContent = `${this.playerName(other)}: drag to turn the menu to you`;
  }

  /**
   * @param side - which player the dialog should be turned to
   */
  optionsOpen(block: DialogBlock, side: Player = "player1") {
    // goes on (from the beginning) when the menu is closed, see the "close" event of the dialog in init()
    if (this.counting) {
      this.countdownPause();
    }

    this.setSide(side);

    this.showDialogBlock(block);

    q<HTMLInputElement>(
      this.parent,
      `input[type="radio"][name="mode"][value="${this.modeIsSingle() ? "single" : "double"}"]`,
    ).checked = true;

    players.forEach((player) => {
      q<HTMLInputElement>(this.parent, `input.name[name="${player}"]`).value = this[player];

      q<HTMLSelectElement>(this.parent, `select.sound[name="${player}"]`).value = this.sound[player];
    });

    q<HTMLSelectElement>(this.parent, `select.size`).value = String(this.rows);

    // nothing picked yet: mark the view the game has chosen by itself
    {
      const view =
        this.view === "auto" ? (this.parent.classList.contains("side-by-side") ? "horizontal" : "vertical") : this.view;

      q<HTMLInputElement>(this.parent, `input[type="radio"][name="view"][value="${view}"]`).checked = true;
    }

    q<HTMLSelectElement>(this.parent, `select.duration`).value = this.duration;

    q<HTMLInputElement>(this.parent, `input.background-switch`).checked = this.background.enabled;

    q<HTMLInputElement>(this.parent, `input.haptics-switch`).checked = this.haptics;

    q<HTMLSelectElement>(this.parent, `select.style`).value = this.styleName;

    if (block === "opt") {
      this.opt.stateSet("rules", "seen");

      this.renderAccount();

      this.renderLeaderboard();
    }

    if (block === "win") {
      this.opt.getImage(q(this.parent, ".win  .image"));
    }

    this.modalOptions.show();
  }

  optionsClose() {
    this.modalOptions.hide();
  }

  unmount(empty: boolean = false) {
    this.countdownStop();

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

    this.background?.stop();

    if (empty) {
      this.background?.destroy();

      this.parent.innerHTML = "";
    }

    this.parent.classList.remove("rubiks");
  }

  modeIsSingle() {
    return this.parent.classList.contains("single");
  }

  modeSwitch(single: boolean = true) {
    this.parent.classList[single ? "add" : "remove"]("single");

    // back to the bottom side when the second player disappears
    this.setSide(this.side);

    this.resizeEvent?.();

    if (single) {
      // nobody to wait for anymore
      if (this.counting) {
        this.countdownStop();

        this.mt.locked = false;

        this.mb.locked = false;
      }
    } else {
      // the second player joins: a fair start for both (after the menu is closed)
      this.countdownBegin();
    }
  }

  /**
   * Changes the size of the board (pattern is always 2 rows smaller). Takes effect with the next init()
   */
  changeRows(rows: number | string) {
    if (!/^\d+$/.test(String(rows))) {
      throw th(`rows don't match \\d+ regex`);
    }

    const parsed = parseInt(String(rows), 10);

    if (!SIZES.includes(parsed)) {
      throw th(`rows should be one of >${SIZES.join(", ")}<, but it is >${parsed}<`);
    }

    this.rows = parsed;
  }
}

/**
 * true when the central part of the board has the same colours as the pattern.
 * Only colours kept in the model are compared, what is in the DOM (classes of the tiles) doesn't matter.
 */
function isSolved(pattern: Matrix, board: Matrix) {
  return compare(pattern.colors(), board.colors(), (a, b) => a === b);
}

export default Rubiks;
