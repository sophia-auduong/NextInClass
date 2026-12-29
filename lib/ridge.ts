/** The mountains drawn on the front page, and, faintly, in the top bar and footer of every other page. */
export const W = 1600, H = 420, TOP = 176, GAP = 10, ROWS = 25;
/** Each mountain: center across, which depth it stands at, half-width, how many lines deep, height, lean. The middle stays low for the headline. */
const PEAKS = [
  [130, 214, 135, 27, 104, 0.5], [335, 262, 105, 30, 92, -0.4], [20, 318, 150, 34, 96, 0.3], [505, 322, 92, 24, 66, 0.5], [235, 378, 125, 28, 92, -0.3], [430, 420, 120, 22, 70, 0.3],
  [705, 296, 96, 19, 36, -0.3], [860, 362, 112, 25, 64, 0.4], [650, 404, 88, 20, 58, -0.4],
  [1085, 252, 84, 25, 72, 0.4], [1290, 226, 104, 30, 128, -0.3], [1500, 204, 100, 26, 92, 0.4], [1160, 334, 108, 27, 88, 0.5], [1405, 318, 130, 32, 116, -0.4], [1590, 372, 120, 30, 104, 0.2], [1030, 412, 100, 22, 62, -0.3], [1290, 416, 120, 22, 74, 0.4],
] as const;
export const n1 = (v: number) => +v.toFixed(1);
export function lift(x: number, y: number) {
  let s = 0;
  for (const [cx, cy, w, deep, h, lean] of PEAKS) {
    const dx = x - cx - lean * (y - cy) * 1.1, side = w * (dx * lean > 0 ? 1.3 : 0.85);
    s += h * Math.exp(-((dx / side) ** 2) - ((y - cy) / deep) ** 2) * (1 + 0.13 * Math.sin(x / 34 + y / 15));
  }
  return (s * s) / (s + 13); // flattens the faint edges, so lines stay level until a mountain begins
}
