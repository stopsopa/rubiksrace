// problem with more colors: https://www.ultraboardgames.com/rubiks-cube/rubiks-race-game-rules.php
export default function produceDomElementsForMatrix(parent: HTMLElement, rows: number): HTMLElement[][] {
  parent.innerHTML = "";

  const tmp: HTMLElement[][] = [];

  for (let i = 0; i < rows; i += 1) {
    const row: HTMLElement[] = [];

    for (let l = 0; l < rows; l += 1) {
      const element = document.createElement("div");

      parent.appendChild(element);

      row.push(element);
    }

    tmp.push(row);
  }

  return tmp;
}
