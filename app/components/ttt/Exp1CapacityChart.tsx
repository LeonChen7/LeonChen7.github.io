import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type ModeId = "sub" | "iso";

interface SeriesSpec {
  id: string;
  labelEn: string;
  labelZh: string;
  color: string;
  dash?: string;
  values: Record<ModeId, number[]>;
}

const NS = [4, 8, 12, 16, 20, 24, 32, 40, 48];

// Exact measured numbers from experiments/ttt/ttt_experiments.py (d=16, 25 passes, 5 seeds)
const SERIES: SeriesSpec[] = [
  {
    id: "linear",
    labelEn: "Linear (256p)",
    labelZh: "Linear (256参)",
    color: "#111111",
    dash: "5 3",
    values: {
      iso: [0.0, 0.0, 0.008, 0.113, 0.287, 0.431, 0.646, 0.79, 0.923],
      sub: [0.059, 0.758, 0.874, 1.064, 1.131, 1.184, 1.256, 1.356, 1.419],
    },
  },
  {
    id: "silu_eq",
    labelEn: "MLP SiLU h=8 (264p)",
    labelZh: "SiLU h=8 (264参·同预算)",
    color: "#b87400",
    dash: "6 2 1.5 2",
    values: {
      iso: [0.051, 0.116, 0.209, 0.301, 0.375, 0.439, 0.574, 0.673, 0.737],
      sub: [0.081, 0.469, 0.441, 0.564, 0.668, 0.713, 0.812, 0.885, 0.916],
    },
  },
  {
    id: "relu_64",
    labelEn: "MLP ReLU h=64 (2112p)",
    labelZh: "ReLU h=64 (2112参)",
    color: "#c9362b",
    dash: "2 2.5",
    values: {
      iso: [0.0, 0.0, 0.0, 0.0, 0.0, 0.001, 0.002, 0.022, 0.052],
      sub: [0.0, 0.088, 0.123, 0.193, 0.266, 0.345, 0.485, 0.586, 0.665],
    },
  },
  {
    id: "silu_64",
    labelEn: "MLP SiLU h=64 (2112p)",
    labelZh: "SiLU h=64 (2112参)",
    color: "#0c718c",
    values: {
      iso: [0.0, 0.0, 0.0, 0.004, 0.018, 0.04, 0.145, 0.303, 0.428],
      sub: [0.001, 0.211, 0.286, 0.46, 0.57, 0.618, 0.754, 0.844, 0.9],
    },
  },
  {
    id: "swiglu_42",
    labelEn: "SwiGLU h=42 (2100p)",
    labelZh: "SwiGLU h=42 (2100参)",
    color: "#6e3cc9",
    values: {
      iso: [0.0, 0.0, 0.0, 0.001, 0.001, 0.005, 0.006, 0.014, 0.037],
      sub: [0.018, 0.104, 0.142, 0.248, 0.334, 0.4, 0.493, 0.583, 0.671],
    },
  },
];

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    modes: Record<ModeId, string>;
    wall: Record<ModeId, string>;
    yLabel: string;
    xLabel: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 3 · empirical recall capacity (d=16, 5 seeds)",
    modes: {
      sub: "Rank-4 subspace keys",
      iso: "Isotropic R¹⁶ keys",
    },
    wall: {
      sub: "linear wall N = 4",
      iso: "linear wall N = d = 16",
    },
    yLabel: "retrieval MSE",
    xLabel: "stored key-value pairs (N)",
    caption:
      "Measured pure-NumPy associative recall (unit targets, 25 passes). On Rank-4 keys, equal-budget TTT-MLP (h=8) beats Linear for all N ≥ 8; at 2100 params, SwiGLU (h=42) cuts SiLU's error by >11× under full-rank overload (0.037 vs. 0.428 at N=48). Hover any N to inspect.",
  },
  zh: {
    figTitle: "图 3 · 高维实测召回容量 (d=16, 5 种子均值)",
    modes: {
      sub: "Rank-4 相关子空间键",
      iso: "各向同性 R¹⁶ 键",
    },
    wall: {
      sub: "线性秩墙 N = 4",
      iso: "线性秩墙 N = d = 16",
    },
    yLabel: "检索误差 MSE",
    xLabel: "写入键值对数量 N",
    caption:
      "真实高维数值实验（25 轮遍历）。在 Rank-4 子空间上，同预算窄层 TTT-MLP (h=8) 从 N≥8 起全线反超线性；而在同样 ~2100 参预算下，主角 SwiGLU (h=42) 在全秩过载时将误差比 SiLU 压低 11 倍以上（N=48 时 0.037 vs 0.428），相关子空间也大幅领先 SiLU。",
  },
};

const W = 600;
const H = 264;
const PAD = { left: 46, right: 18, top: 20, bottom: 40 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export function Exp1CapacityChart() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [mode, setMode] = useState<ModeId>("sub");
  const [hoverIdx, setHoverIdx] = useState<number>(4); // default inspect N = 20

  const yMax = mode === "sub" ? 1.5 : 1.0;
  const xPos = (n: number) => PAD.left + ((n - NS[0]) / (NS[NS.length - 1] - NS[0])) * PLOT_W;
  const yPos = (val: number) => PAD.top + (1 - Math.min(yMax, Math.max(0, val)) / yMax) * PLOT_H;

  const wallN = mode === "sub" ? 4 : 16;
  const wallX = xPos(wallN);
  const yTicks = mode === "sub" ? [0, 0.5, 1.0, 1.5] : [0, 0.25, 0.5, 0.75, 1.0];
  const inspectedN = NS[hoverIdx] ?? 20;
  const inspectX = xPos(inspectedN);

  const handlePointer = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bestDist = Infinity;
    NS.forEach((n, idx) => {
      const dist = Math.abs(xPos(n) - sx);
      if (dist < bestDist) {
        bestDist = dist;
        best = idx;
      }
    });
    setHoverIdx(best);
  };

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label="Key distribution">
          {(["sub", "iso"] as ModeId[]).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {t.modes[m]}
            </button>
          ))}
        </div>
      </div>

      <div className="ttt-fig__stage">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ display: "block", width: "100%", height: "auto", cursor: "crosshair" }}
          onPointerMove={(e) => handlePointer(e.clientX, e.currentTarget)}
          onClick={(e) => handlePointer(e.clientX, e.currentTarget)}
        >
          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = yPos(tick);
            return (
              <g key={tick}>
                <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#ececec" strokeWidth="1" />
                <text
                  x={PAD.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#737373"
                  fontSize="10.5"
                  fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                >
                  {tick.toFixed(mode === "iso" ? 2 : 1)}
                </text>
              </g>
            );
          })}

          {/* Vertical inspected hairline */}
          <line
            x1={inspectX}
            y1={PAD.top}
            x2={inspectX}
            y2={PAD.top + PLOT_H}
            stroke="#dcdcdc"
            strokeWidth="1"
          />

          {/* Linear rank wall reference line */}
          <line
            x1={wallX}
            y1={PAD.top}
            x2={wallX}
            y2={PAD.top + PLOT_H}
            stroke="#737373"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <text
            x={wallX + 6}
            y={PAD.top + 13}
            fill="#737373"
            fontSize="10.5"
            fontFamily='"IBM Plex Mono", ui-monospace, monospace'
          >
            {t.wall[mode]}
          </text>

          {/* Axes */}
          <line
            x1={PAD.left}
            y1={PAD.top}
            x2={PAD.left}
            y2={PAD.top + PLOT_H}
            stroke="#cfcfcf"
            strokeWidth="1"
          />
          <line
            x1={PAD.left}
            y1={PAD.top + PLOT_H}
            x2={W - PAD.right}
            y2={PAD.top + PLOT_H}
            stroke="#cfcfcf"
            strokeWidth="1"
          />

          {/* X ticks */}
          {NS.map((n, idx) => {
            const x = xPos(n);
            const active = idx === hoverIdx;
            return (
              <text
                key={n}
                x={x}
                y={PAD.top + PLOT_H + 16}
                textAnchor="middle"
                fill={active ? "#111111" : "#737373"}
                fontWeight={active ? 600 : 400}
                fontSize="10.5"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                {n}
              </text>
            );
          })}

          {/* Axis labels */}
          <text
            x={PAD.left + PLOT_W * 0.5}
            y={H - 6}
            textAnchor="middle"
            fill="#737373"
            fontSize="10.5"
            fontFamily='"IBM Plex Mono", ui-monospace, monospace'
          >
            {t.xLabel}
          </text>

          {/* Data curves */}
          {SERIES.map((s) => {
            const vals = s.values[mode];
            const dAttr = vals
              .map((val, idx) => `${idx === 0 ? "M" : "L"}${xPos(NS[idx]).toFixed(1)},${yPos(val).toFixed(1)}`)
              .join(" ");
            const dotVal = vals[hoverIdx] ?? 0;
            return (
              <g key={s.id}>
                <path
                  d={dAttr}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeDasharray={s.dash}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={inspectX}
                  cy={yPos(dotVal)}
                  r="3.8"
                  fill="#ffffff"
                  stroke={s.color}
                  strokeWidth="2"
                />
              </g>
            );
          })}
        </svg>

        {/* Precision readout strip at inspected N */}
        <div className="ttt-fig__readout">
          <span className="ink">N = {inspectedN}</span>
          {SERIES.map((s) => (
            <span key={s.id} className="ttt-fig__legend-item">
              <span className="ttt-fig__swatch" style={{ background: s.color }} />
              <span className="muted">{lang === "zh" ? s.labelZh : s.labelEn}</span>
              <span className="ink">{s.values[mode][hoverIdx].toFixed(3)}</span>
            </span>
          ))}
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
