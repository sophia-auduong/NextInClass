// Draws app/ridge.svg, the faint mountain lines used in the top bar and footer. Run it after changing lib/ridge.ts.
import { writeFile } from "node:fs/promises";
import { GAP, ROWS, TOP, W, lift, n1 } from "../lib/ridge.ts";
const STEP = 8, X = Array.from({ length: W / STEP + 1 }, (_, i) => i * STEP);
const Y = Array.from({ length: ROWS }, (_, r) => X.map((x) => { const y = TOP + r * GAP, z = lift(x, y); return z < 0.35 ? y : y - z; }));
// Only the part of a line that no nearer mountain covers, because the file is used as a stencil and can't hide anything itself.
let d = "";
Y.forEach((ys, r) => {
  let on = false;
  ys.forEach((y, i) => {
    const seen = Y.slice(r + 1).every((n) => n[i] > y);
    if (seen && on && ys[i - 1] === y && ys[i + 1] === y && Y.slice(r + 1).every((n) => n[i + 1] > y)) return;
    if (seen) d += `${on ? "L" : "M"}${X[i]} ${n1(y)}`;
    on = seen;
  });
});
await writeFile(new URL("../app/ridge.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 60 ${W} 360" width="${W}" height="360"><path d="${d}" fill="none" stroke="#000" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>\n`);
console.log(`ridge.svg drawn, ${Math.round(d.length / 1024)} KB`);
