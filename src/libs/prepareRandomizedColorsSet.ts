import { BLANK, list, type Blank, type Color } from "./constants.ts";

import shuffleArray from "./shuffleArray.ts";

export default function prepareRandomizedColorsSet(rows: number, central: boolean): (Color | Blank)[] {
  const tmp: (Color | Blank)[] = [];

  let ofEachColor = 4;

  if (central) {
    ofEachColor -= 1;
  }

  for (let i = 0, l = list.length; i < l; i += 1) {
    const currentColor = list[i];

    for (let k = 0; k < ofEachColor; k += 1) {
      tmp.push(currentColor);
    }
  }

  if (!central) {
    tmp.push(BLANK);
  }

  shuffleArray(tmp);

  return tmp;
}
