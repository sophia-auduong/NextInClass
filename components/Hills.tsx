import type { CSSProperties } from "react";
import { GAP, H, ROWS, TOP, W, lift, n1 } from "@/lib/ridge";
/**
 * Front page art: a "competitive landscape" of stacked lines. Each line runs flat, then swells where a mountain stands,
 * and hides whatever is behind it. Decorative, drawn on the server from the list in lib/ridge.ts, so it is the same every time.
 * `npm run ridge` redraws the faint copy used on the other pages.
 */
/** One line across the page, straight where the ground is flat. */
function profile(row: number) {
  const y = TOP + row * GAP, pts: [number, number][] = [];
  for (let x = -60; x <= W + 60; x += 20) { const z = lift(x, y); pts.push([x, z < 0.35 ? y : y - z]); }
  let d = `M-60 ${n1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, a] = pts[i], b = pts[i + 1][1];
    if (a === y && b === y && pts[i - 1][1] === y) { if (pts[i + 2]?.[1] !== y) d += `H${x + 10}`; continue; }
    d += `Q${x} ${n1(a)} ${x + 10} ${n1((a + b) / 2)}`;
  }
  return `${d}H${W + 60}`;
}
const LINES = Array.from({ length: ROWS }, (_, i) => profile(i));
/** Pulses of light run along a line and pass behind nearer mountains: line, seconds to cross, head start, and whether it is peach. */
const PULSES = [[1, 44, 35, 1], [3, 48, 10, 0], [6, 42, 24, 0], [8, 50, 44, 1], [10, 46, 17, 0], [13, 50, 31, 0], [15, 44, 4, 1], [17, 48, 40, 0], [19, 46, 22, 0], [22, 50, 9, 1]] as const;
/** Three strokes share one leading edge, long and faint to short and bright, so the tail fades out. */
const TAIL = [[70, 0.3], [42, 0.5], [16, 1]] as const;
/** Speckles in the sky, scattered by a fixed recipe and kept away from the headline. */
const DOTS = (() => {
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, a: [number, number, number, number][] = [];
  while (a.length < 90) { const x = r() * W, y = -330 + r() * 480; if (x > 330 && x < 1270) continue; a.push([n1(x), n1(y), n1(0.6 + r() ** 3 * 2), n1(0.25 + r() * 0.55)]); }
  return a;
})();

export default function Hills() {
  return (
    <div className="land-box"><svg className="land-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g className="dots">{DOTS.map(([x, y, r, o], i) => <circle key={i} cx={x} cy={y} r={r} opacity={o} />)}</g>
      {LINES.map((d, i) => (
        <g key={i} className="row" style={{ "--i": i, "--deep": `${Math.round((i / (ROWS - 1)) * 100)}%` } as CSSProperties}>
          <path d={`${d}V${H + 60}H-60Z`} />
          {PULSES.filter(([row]) => row === i).map(([, dur, head, peach]) => (
            <g key={dur} className={peach ? "pulse peach" : "pulse"} style={{ animationDuration: `${dur}s`, animationDelay: `-${head}s` }}>{TAIL.map(([len, o]) => <path key={len} pathLength={1000} d={d} opacity={o} style={{ "--l": `${len}px` } as CSSProperties} />)}</g>
          ))}
        </g>
      ))}
    </svg></div>
  );
}
