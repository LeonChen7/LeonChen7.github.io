/**
 * Shared drawing for the "energy landscape" picture of a next-token choice.
 *
 * Each candidate token is a well whose depth is its logit: the deeper the
 * well, the more likely the token. Greedy decoding drops the ball into the
 * deepest well. Memory reshapes the floor.
 */

export const MONO = '"IBM Plex Mono", ui-monospace, monospace';
export const INK = "#111111";
export const MUTED = "#737373";
export const FAINT = "#d9d9d9";
export const GOOD = "#0c718c";
export const BAD = "#c9362b";

export interface Well {
  token: string;
  /** Logit relative to the backbone's top choice (0 = top, negative = shallower). */
  logit: number;
}

interface LandscapeProps {
  wells: Well[];
  /** Logits before memory, drawn as a faint ghost floor. */
  ghost?: Well[];
  x: number;
  y: number;
  width: number;
  height: number;
  /** Logit range drawn: wells deeper than `-depthRange` below the top are clipped. */
  depthRange?: number;
  highlight?: string;
  ballColor?: string;
  label?: string;
  /** Small arrows on wells: +1 pressed deeper, -1 lifted. */
  arrows?: Record<string, number>;
}

/** Index of the deepest well (greedy choice). */
export function argmax(wells: Well[]): number {
  let best = 0;
  wells.forEach((w, i) => {
    if (w.logit > wells[best].logit) best = i;
  });
  return best;
}

function floorPath(
  wells: Well[],
  x: number,
  y: number,
  width: number,
  height: number,
  depthRange: number,
  top: number,
): { d: string; bottoms: { x: number; y: number }[] } {
  const n = wells.length;
  const step = width / n;
  const sigma = step * 0.28;
  const rim = y + height * 0.12;
  const usable = height * 0.68;
  // Depth below the rim: the top token reaches the full usable depth.
  const depth = (logit: number) => {
    const rel = Math.max(-depthRange, Math.min(depthRange * 0.25, logit - top));
    return usable * (1 + rel / depthRange) * 0.92 + usable * 0.06;
  };
  const centres = wells.map((_, i) => x + step * (i + 0.5));
  const pts: string[] = [];
  const samples = 160;
  for (let s = 0; s <= samples; s++) {
    const px = x + (width * s) / samples;
    let dip = 0;
    wells.forEach((w, i) => {
      const g = Math.exp(-(((px - centres[i]) / sigma) ** 2));
      dip = Math.max(dip, depth(w.logit) * g);
    });
    pts.push(`${s === 0 ? "M" : "L"}${px.toFixed(1)},${(rim + dip).toFixed(1)}`);
  }
  return {
    d: pts.join(" "),
    bottoms: wells.map((w, i) => ({ x: centres[i], y: rim + depth(w.logit) })),
  };
}

export function Landscape({
  wells,
  ghost,
  x,
  y,
  width,
  height,
  depthRange = 8,
  highlight,
  ballColor = INK,
  label,
  arrows,
}: LandscapeProps) {
  // Depth is drawn relative to the backbone's top choice when a ghost is given,
  // so a well that moves is seen to move.
  const top = ghost ? Math.max(...ghost.map((w) => w.logit)) : Math.max(...wells.map((w) => w.logit));
  const now = floorPath(wells, x, y, width, height, depthRange, top);
  const before = ghost ? floorPath(ghost, x, y, width, height, depthRange, top) : null;
  const pick = argmax(wells);
  const ball = now.bottoms[pick];
  return (
    <g>
      {label && (
        <text x={x} y={y + 8} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
          {label}
        </text>
      )}
      {before && <path d={before.d} fill="none" stroke={FAINT} strokeWidth={1.2} strokeDasharray="3 3" />}
      <path d={now.d} fill="none" stroke={INK} strokeWidth={1.5} style={{ transition: "d 0.35s ease" }} />
      {wells.map((w, i) => {
        const b = now.bottoms[i];
        const deep = w.logit - top < -depthRange;
        return (
          <g key={w.token}>
            <text
              x={b.x}
              y={y + height + 2}
              textAnchor="middle"
              fill={w.token === highlight ? GOOD : i === pick ? INK : MUTED}
              fontSize={10.5}
              fontFamily={MONO}
            >
              {w.token}
            </text>
            {deep && (
              <text x={b.x} y={b.y - 6} textAnchor="middle" fill={MUTED} fontSize={9} fontFamily={MONO}>
                {(w.logit - top).toFixed(0)}
              </text>
            )}
          </g>
        );
      })}
      {arrows &&
        wells.map((w, i) => {
          const dir = arrows[w.token];
          if (!dir) return null;
          const b = now.bottoms[i];
          const ax = b.x + 16;
          const y1 = b.y - 26;
          const y2 = b.y - 8;
          return dir > 0 ? (
            <path key={`a${w.token}`} d={`M${ax},${y1} L${ax},${y2} M${ax - 3},${y2 - 4} L${ax},${y2} L${ax + 3},${y2 - 4}`} stroke={GOOD} strokeWidth={1.3} fill="none" />
          ) : (
            <path key={`a${w.token}`} d={`M${ax},${y2} L${ax},${y1} M${ax - 3},${y1 + 4} L${ax},${y1} L${ax + 3},${y1 + 4}`} stroke={MUTED} strokeWidth={1.1} fill="none" />
          );
        })}
      <circle
        r={6}
        fill={ballColor}
        style={{ transform: `translate(${ball.x}px, ${ball.y - 7}px)`, transition: "transform 0.45s cubic-bezier(.3,1.4,.5,1)" }}
      />
    </g>
  );
}
