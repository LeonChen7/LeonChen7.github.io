import { useEffect, useMemo, useRef, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, MONO, MUTED } from "./landscape";

interface Fork {
  token: string;
  runnerUp: string;
  /** Logit margin of the greedy token over the runner-up. */
  margin: number;
  /** Off-target tilt each write leaves at this position (illustrative). */
  drift: number;
}

// Illustrative: the backbone's greedy first line, with a few near-ties.
const FORKS: Fork[] = [
  { token: "#", runnerUp: "mkdir", margin: 5.5, drift: 0.01 },
  { token: " Create", runnerUp: " Ensure", margin: 0.35, drift: 0.012 },
  { token: " the", runnerUp: " a", margin: 1.8, drift: 0.02 },
  { token: " backup", runnerUp: " target", margin: 3.5, drift: 0.006 },
  { token: " directory", runnerUp: " folder", margin: 0.9, drift: 0.015 },
  { token: " and", runnerUp: ",", margin: 2.6, drift: 0.004 },
  { token: " copy", runnerUp: " move", margin: 1.2, drift: 0.01 },
  { token: " the", runnerUp: " all", margin: 4.0, drift: 0.003 },
  { token: " logs", runnerUp: " files", margin: 0.6, drift: 0.018 },
];

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    writes: string;
    radius: string;
    roll: string;
    backbone: string;
    other: string;
    gauge: string;
    maxTilt: string;
    same: string;
    diverged: (tok: string, k: number) => string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 6 · the marble and the knife-edges",
    writes: "writes so far",
    radius: "r",
    roll: "roll again",
    backbone: "backbone's line",
    other: "a different episode",
    gauge: "grey: margin at the fork · black: tilt left there by unrelated writes",
    maxTilt: "largest tilt on the line",
    same: "same line as the backbone",
    diverged: (tok, k) => `switches to "${tok}" at token ${k}`,
    caption:
      "For reference only. Greedy decoding is a marble rolling along a track that forks at every token. Most forks are steep; a few are knife-edges where two tokens are almost tied. Every write leaves a small tilt at forks that have nothing to do with its lesson. Each tilt stays far below r, but the first knife-edge it tips sends the marble down a different track, and everything after it is a different episode.",
  },
  zh: {
    figTitle: "图 6 · 小球与刀刃",
    writes: "已写入次数",
    radius: "r",
    roll: "再滚一次",
    backbone: "骨干原本的输出",
    other: "另一个回合",
    gauge: "灰：岔口处的差距 · 黑：无关写入在这里留下的倾斜",
    maxTilt: "这一行上的最大倾斜",
    same: "和骨干的输出一样",
    diverged: (tok, k) => `在第 ${k} 个 token 改走「${tok}」`,
    caption:
      "仅供参考。贪心解码就像一颗小球沿着轨道滚，每个 token 都是一个岔口。大多数岔口很陡，少数几个是刀刃：两个 token 几乎打平。每次写入都会在和它的教训无关的岔口留下一点倾斜。每个倾斜都远小于 r，但只要它把第一个刀刃推过去，小球就滚上另一条轨道，后面就是另一个回合了。",
  },
};

const W = 600;
const H = 250;
const X0 = 34;
const X1 = W - 26;
const MAIN_Y = 66;
const ALT_Y = 150;

export function ForkingTrackWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [n, setN] = useState(30);
  const [r, setR] = useState(4);
  const [rollKey, setRollKey] = useState(0);

  const tilts = FORKS.map((f) => Math.min(r, f.drift * n));
  const first = FORKS.findIndex((f, i) => tilts[i] > f.margin);
  const step = (X1 - X0) / FORKS.length;
  const forkX = (i: number) => X0 + step * i + step * 0.15;

  // The marble's path as a polyline.
  const path = useMemo(() => {
    const pts: [number, number][] = [[X0 - 14, MAIN_Y]];
    if (first === -1) {
      pts.push([X1, MAIN_Y]);
    } else {
      const fx = forkX(first);
      pts.push([fx, MAIN_Y], [fx + step * 0.55, ALT_Y], [X1, ALT_Y]);
    }
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);

  const marbleRef = useRef<SVGCircleElement>(null);
  useEffect(() => {
    const el = marbleRef.current;
    if (!el) return;
    const lens = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    const total = lens.reduce((a, b) => a + b, 0);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dur = reduce ? 1 : 1600;
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const u = Math.min(1, (now - t0) / dur);
      const eased = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      let d = eased * total;
      let i = 0;
      while (i < lens.length - 1 && d > lens[i]) {
        d -= lens[i];
        i += 1;
      }
      const f = lens[i] === 0 ? 0 : d / lens[i];
      const x = path[i][0] + (path[i + 1][0] - path[i][0]) * f;
      const y = path[i][1] + (path[i + 1][1] - path[i][1]) * f;
      el.setAttribute("cx", x.toFixed(1));
      el.setAttribute("cy", (y - 6).toFixed(1));
      if (u < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [path, rollKey]);

  const pathD = path.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const maxTilt = Math.max(...tilts);

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <button type="button" className="ttt-fig__btn ttt-fig__btn--action" onClick={() => setRollKey((k) => k + 1)}>
          {t.roll}
        </button>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          <text x={X0 - 14} y={MAIN_Y - 30} fill={MUTED} fontSize={10} fontFamily={MONO}>
            {t.backbone}
          </text>
          {/* main track */}
          <line x1={X0 - 14} x2={X1} y1={MAIN_Y} y2={MAIN_Y} stroke={first === -1 ? INK : "#bdbdbd"} strokeWidth={2} />
          {/* lower track: where a switched marble ends up */}
          <line x1={X0} x2={X1} y1={ALT_Y} y2={ALT_Y} stroke="#ececec" strokeWidth={2} strokeDasharray="4 4" />
          <text x={X1} y={ALT_Y + 16} textAnchor="end" fill={MUTED} fontSize={10} fontFamily={MONO} fontStyle="italic">
            {t.other}
          </text>

          {FORKS.map((f, i) => {
            const fx = forkX(i);
            const crossed = tilts[i] > f.margin;
            const isFirst = i === first;
            const scale = 9;
            const mh = Math.min(30, f.margin * scale);
            const th = Math.min(30, tilts[i] * scale);
            return (
              <g key={i} fontFamily={MONO}>
                {/* branch to the runner-up */}
                <line
                  x1={fx}
                  y1={MAIN_Y}
                  x2={fx + step * 0.55}
                  y2={ALT_Y}
                  stroke={isFirst ? BAD : "#e3e3e3"}
                  strokeWidth={isFirst ? 2 : 1.2}
                />
                <text x={fx + step * 0.5} y={MAIN_Y - 10} textAnchor="middle" fill={first !== -1 && i > first ? "#b5b5b5" : INK} fontSize={10.5}>
                  {f.token.trim() || "#"}
                </text>
                <text
                  x={fx + step * 0.42}
                  y={MAIN_Y + 34}
                  textAnchor="middle"
                  fill={isFirst ? BAD : "#b0b0b0"}
                  fontSize={9}
                  transform={`rotate(57 ${fx + step * 0.42} ${MAIN_Y + 34})`}
                >
                  {f.runnerUp.trim() || ","}
                </text>
                {/* knife-edge marker */}
                {f.margin < 1 && <path d={`M${fx - 4},${MAIN_Y + 4} L${fx},${MAIN_Y - 2} L${fx + 4},${MAIN_Y + 4}`} fill="none" stroke={MUTED} strokeWidth={1} />}
                {/* gauge */}
                <rect x={fx + step * 0.18} y={H - 22 - mh} width={7} height={mh} fill="#e5e5e5" />
                <rect x={fx + step * 0.18 + 8} y={H - 22 - th} width={7} height={th} fill={crossed ? BAD : INK} />
              </g>
            );
          })}
          <line x1={X0} x2={X1} y1={H - 22} y2={H - 22} stroke="#ececec" />
          <text x={X0} y={H - 8} fill={MUTED} fontSize={9.5} fontFamily={MONO}>
            {t.gauge}
          </text>

          <path d={pathD} fill="none" stroke={first === -1 ? GOOD : BAD} strokeWidth={2.4} strokeLinejoin="round" opacity={0.85} />
          <circle ref={marbleRef} r={6} cx={X0 - 14} cy={MAIN_Y - 6} fill={first === -1 ? GOOD : BAD} />
        </svg>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px" }}>
          <span style={{ minWidth: 120 }}>
            {t.writes} = {n}
          </span>
          <input className="ttt-fig__range" type="range" min={0} max={80} step={1} value={n} aria-label={t.writes} onChange={(e) => setN(Number(e.target.value))} />
        </div>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px 10px" }}>
          <span style={{ minWidth: 120 }}>
            {t.radius} = {r}
          </span>
          <input className="ttt-fig__range" type="range" min={0.5} max={8} step={0.5} value={r} aria-label={t.radius} onChange={(e) => setR(Number(e.target.value))} />
        </div>
        <div className="ttt-fig__readout">
          <span>
            {t.maxTilt} = {maxTilt.toFixed(2)} ≤ r = {r}
          </span>
          <span style={{ color: first === -1 ? GOOD : BAD }}>
            <b>{first === -1 ? t.same : t.diverged(FORKS[first].runnerUp.trim(), first + 1)}</b>
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
