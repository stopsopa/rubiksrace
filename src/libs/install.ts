/**
 * The game installed as an app ("Add to Home Screen", see "Installable app" in README.md): who can do it
 * and whether it is already done. Used by the tab "Install" of the menu and by the full screen button (Rubiks.ts).
 */

/**
 * Chrome / Edge / Android: the browser tells the page that the game can be installed and lets the page open
 * the installation window when the player asks for it. Not in the types of TypeScript: not a standard yet
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * iPhone or iPad, whatever the browser: all of them are Safari inside and all have Share -> "Add to Home Screen".
 * An iPad introduces itself as a Mac, the only difference is the touch screen (no Mac has one)
 */
export function isIOS(
  userAgent: string = navigator.userAgent,
  maxTouchPoints: number = navigator.maxTouchPoints,
): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) {
    return true;
  }

  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/**
 * true: the game was opened from its own icon, not in a tab of the browser
 */
export function isInstalled(): boolean {
  // Safari on iPhone / iPad, from before it understood the media query below
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) {
    return true;
  }

  return ["standalone", "fullscreen", "minimal-ui"].some(
    (mode) => window.matchMedia(`(display-mode: ${mode})`).matches,
  );
}
