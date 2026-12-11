import { useMemo, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, MONO, MUTED } from "./landscape";

type SpreadId = "diffuse" | "local";

const LENGTHS = [50, 150, 300, 600];
const COLORS = ["#9aa7b0", "#0c718c", "#b87400", "#c9362b"];
const DASH = ["2 3", "", "6 2 1.5 2", ""];
const CHECKPOINTS = Array.from({ length: 21 }, (_, i) => i * 10); // 0..200 writes
const EPISODES = 240;
const RADII = [0.25, 1, 4];
// Off-target tilt each write leaves per token (standard deviation, in logits).
const SPREAD: Record<SpreadId, number> = { diffuse: 0.004, local: 0.001 };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Monte Carlo over toy episodes. Each episode is a greedy line of tokens with
 * a margin over its runner-up: 5% are contested (exponential, mean 0.8), the
 * rest are confident (3 + exponential, mean 4). Each write adds an independent
 * Gaussian tilt to every token, clipped to [-r, r]. The line diverges at the
 * first token whose tilt toward the runner-up exceeds its margin.
 */
function simulate(sigma: number, r: number) {
  const rand = mulberry32(7);
  const gauss = () => {
    const u = Math.max(1e-12, rand());
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const Lmax = LENGTHS[LENGTHS.length - 1];
  // diverged[l][c]: episodes whose first l tokens already contain a flip at checkpoint c
  const counts = LENGTHS.map(() => new Array<number>(CHECKPOINTS.length).fill(0));
  let tiltSum = 0;
  let tiltN = 0;
  for (let e = 0; e < EPISODES; e++) {
    const margin = new Float64Array(Lmax);
    for (let i = 0; i < Lmax; i++) {
      margin[i] = rand() < 0.05 ? -0.8 * Math.log(1 - rand()) : 3 - 4 * Math.log(1 - rand());
    }
    const walk = new Float64Array(Lmax);
    for (let c = 1; c < CHECKPOINTS.length; c++) {
      const dw = CHECKPOINTS[c] - CHECKPOINTS[c - 1];
      const sd = sigma * Math.sqrt(dw);
      let firstFlip = Lmax;
      for (let i = 0; i < Lmax; i++) {
        walk[i] += sd * gauss();
        const tilt = Math.max(-r, Math.min(r, walk[i]));
        if (c === CHECKPOINTS.length - 1) {
          tiltSum += Math.abs(tilt);
          tiltN += 1;
        }
        if (firstFlip === Lmax && tilt > margin[i]) firstFlip = i;
      }
      LENGTHS.forEach((L, li) => {
        if (firstFlip < L) counts[li][c] += 1;
      });
    }
  }
  return {
    curves: counts.map((row) => row.map((k) => k / EPISODES)),
    meanTilt: tiltSum / Math.max(1, tiltN),
  };
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    spread: Record<SpreadId, string>;
    radius: string;
    tokens: string;
    xLabel: string;
    yLabel: string;
    meanTilt: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 7 · toy Monte Carlo: per-token bounds vs. whole episodes",
    spread: { diffuse: "writes spill everywhere", local: "writes 4× more local" },
    radius: "r",
    tokens: "tokens",
    xLabel: "writes so far",
    yLabel: "episodes that diverge",
    meanTilt: "mean |tilt| at 200 writes",
    caption:
      "Measured on a toy, not on an agent: 240 seeded episodes, each a line of tokens where 5% of positions are near-ties. Every write leaves an independent tiny tilt on every token. The fraction of episodes whose greedy line changes keeps rising with writes and with output length, while the tilts themselves stay far below r. Changing r does nothing; making writes more local is what helps.",
  },
  zh: {
    figTitle: "图 7 · 玩具蒙特卡洛：每个 token 有界 vs 整个回合",
    spread: { diffuse: "写入四处外溢", local: "写入更局部（4 倍）" },
    radius: "r",
    tokens: "个 token",
    xLabel: "已写入次数",
    yLabel: "发生分叉的回合比例",
    meanTilt: "200 次写入后平均 |倾斜|",
    caption:
      "在玩具模型上实测，不是在智能体上：240 个固定种子的回合，每个回合是一行 token，其中 5% 的位置是近平局。每次写入都在每个 token 上留下一点独立的小倾斜。贪心输出被改变的回合比例随写入次数和输出长度一路上升，而倾斜本身一直远小于 r。改 r 没有用，让写入更局部才有用。",
  },
};

const W = 600;
const H = 270;
const PAD = { left: 48, right: 92, top: 18, bottom: 40 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;

export function DivergenceChart() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [spread, setSpread] = useState<SpreadId>("diffuse");
  const [r, setR] = useState(4);
  const [hover, setHover] = useState(20);

  const { curves, meanTilt } = useMemo(() => simulate(SPREAD[spread], r), [spread, r]);
  const xPos = (w: number) => PAD.left + (w / 200) * PW;
  const yPos = (v: number) => PAD.top + (1 - v) * PH;
  const hx = xPos(CHECKPOINTS[hover]);

  const onPointer = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    const w = Math.max(0, Math.min(200, ((sx - PAD.left) / PW) * 200));
    setHover(Math.round(w / 10));
  };

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group">
          {(Object.keys(SPREAD) as SpreadId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={spread === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={spread === id}
              onClick={() => setSpread(id)}
            >
              {t.spread[id]}
            </button>
          ))}
          <span className="muted">{t.radius}:</span>
          {RADII.map((v) => (
            <button
              key={v}
              type="button"
              className={r === v ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={r === v}
              onClick={() => setR(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ display: "block", width: "100%", height: "auto", cursor: "crosshair" }}
          onPointerMove={(e) => onPointer(e.clientX, e.currentTarget)}
          role="img"
          aria-label={t.figTitle}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={yPos(v)} y2={yPos(v)} stroke="#ececec" />
              <text x={PAD.left - 8} y={yPos(v) + 3.5} textAnchor="end" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          {[0, 50, 100, 150, 200].map((w) => (
            <text key={w} x={xPos(w)} y={PAD.top + PH + 16} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
              {w}
            </text>
          ))}
          <text x={PAD.left + PW / 2} y={H - 4} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.xLabel}
          </text>
          <text
            x={14}
            y={PAD.top + PH / 2}
            textAnchor="middle"
            fill={MUTED}
            fontSize={10.5}
            fontFamily={MONO}
            transform={`rotate(-90 14 ${PAD.top + PH / 2})`}
          >
            {t.yLabel}
          </text>
          <line x1={hx} x2={hx} y1={PAD.top} y2={PAD.top + PH} stroke="#dcdcdc" />
          {curves.map((row, li) => {
            const d = row.map((v, c) => `${c === 0 ? "M" : "L"}${xPos(CHECKPOINTS[c]).toFixed(1)},${yPos(v).toFixed(1)}`).join(" ");
            const last = row[row.length - 1];
            return (
              <g key={LENGTHS[li]}>
                <path d={d} fill="none" stroke={COLORS[li]} strokeWidth={1.8} strokeDasharray={DASH[li] || undefined} />
                <circle cx={hx} cy={yPos(row[hover])} r={3} fill={COLORS[li]} />
                <text x={W - PAD.right + 8} y={yPos(last) + 3.5} fill={COLORS[li]} fontSize={10.5} fontFamily={MONO}>
                  {LENGTHS[li]} {t.tokens}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__readout">
          <span>
            {t.xLabel}: <b>{CHECKPOINTS[hover]}</b>
          </span>
          {LENGTHS.map((L, li) => (
            <span key={L} className="ttt-fig__legend-item">
              <span className="ttt-fig__swatch" style={{ background: COLORS[li] }} />
              {L}: {Math.round(curves[li][hover] * 100)}%
            </span>
          ))}
          <span style={{ color: meanTilt < r / 10 ? GOOD : BAD }}>
            {t.meanTilt} = {meanTilt.toFixed(3)} ({lang === "en" ? "r" : "r"} = {r})
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
