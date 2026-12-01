/**
 * The classic set of easing functions (Robert Penner's equations), with the same names and the same results as on
 * https://easings.net : 10 families (Sine, Quad, Cubic, Quart, Quint, Expo, Circ, Back, Elastic, Bounce),
 * each in three variants (In, Out, InOut), plus "linear".
 *
 * Easing function takes the progress of the animation (0 = start, 1 = end) and returns how far the animated thing is
 * (0 = at the start position, 1 = at the end position, can go below 0 or above 1 for Back and Elastic).
 *
 * Written from the equations (not copied from easings.net, which is under GPL): one function per family
 * and the Out / InOut variants derived from it.
 */
export type Easing = (progress: number) => number;

const { pow, sqrt, sin, cos, PI } = Math;

// how far "Back" goes behind the start / the end (1.70158 = 10%)
const BACK = 1.70158;

/**
 * The same movement played backwards: what was slow at the start is slow at the end
 */
const out =
  (easeIn: Easing): Easing =>
  (x) =>
    1 - easeIn(1 - x);

/**
 * First half as "In", second half as "Out"
 */
const inOut =
  (easeIn: Easing): Easing =>
  (x) =>
    x < 0.5 ? easeIn(2 * x) / 2 : 1 - easeIn(2 - 2 * x) / 2;

const power =
  (exponent: number): Easing =>
  (x) =>
    pow(x, exponent);

const sineIn: Easing = (x) => 1 - cos((x * PI) / 2);

const expoIn: Easing = (x) => (x === 0 ? 0 : pow(2, 10 * x - 10));

const circIn: Easing = (x) => 1 - sqrt(1 - pow(x, 2));

const backIn =
  (overshoot: number): Easing =>
  (x) =>
    (overshoot + 1) * x * x * x - overshoot * x * x;

const elasticIn =
  (period: number): Easing =>
  (x) => {
    if (x === 0 || x === 1) {
      return x;
    }

    return -pow(2, 10 * x - 10) * sin(((10 * x - 10) * 2 * PI) / period - PI / 2);
  };

const bounceOut: Easing = (x) => {
  // four parabolas, each one lower and shorter than the previous
  const strength = 7.5625;

  const length = 2.75;

  if (x < 1 / length) {
    return strength * x * x;
  }

  if (x < 2 / length) {
    const t = x - 1.5 / length;

    return strength * t * t + 0.75;
  }

  if (x < 2.5 / length) {
    const t = x - 2.25 / length;

    return strength * t * t + 0.9375;
  }

  const t = x - 2.625 / length;

  return strength * t * t + 0.984375;
};

const bounceIn = out(bounceOut);

const family = (name: string, easeIn: Easing, easeInOut: Easing = inOut(easeIn)): Record<string, Easing> => ({
  [`easeIn${name}`]: easeIn,
  [`easeOut${name}`]: out(easeIn),
  [`easeInOut${name}`]: easeInOut,
});

/**
 * In the order of https://easings.net
 */
const easings: Record<string, Easing> = {
  linear: (x) => x,
  ...family("Sine", sineIn),
  ...family("Quad", power(2)),
  ...family("Cubic", power(3)),
  ...family("Quart", power(4)),
  ...family("Quint", power(5)),
  ...family("Expo", expoIn),
  ...family("Circ", circIn),
  // InOut variants of Back and Elastic are tuned separately (bigger overshoot, longer period), to look like the other two
  ...family("Back", backIn(BACK), inOut(backIn(BACK * 1.525))),
  ...family("Elastic", elasticIn(3), inOut(elasticIn(4.5))),
  ...family("Bounce", bounceIn),
};

export default easings;

/**
 * Css version of an easing function: https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function/linear
 * The function is sampled in equal steps and the browser draws straight lines between the points.
 *
 * @param points - more = closer to the original (Elastic and Bounce need a lot of them)
 */
export function toCss(easing: Easing, points: number = 60): string {
  const values: string[] = [];

  for (let i = 0; i <= points; i += 1) {
    // "+" removes trailing zeros: 0.500 -> 0.5
    values.push(String(+easing(i / points).toFixed(4)));
  }

  return `linear(${values.join(", ")})`;
}
