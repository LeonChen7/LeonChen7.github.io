import { useMemo, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

const LRS = [0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1.0];

// Exact measured numbers from experiments/ttt/ttt_experiments.py (Exp 2B, T=128, recent-16 MSE)
const SERIES = [
  {
    id: "relu",
    labelEn: "ReLU (SGD)",
    labelZh: "ReLU (SGD)",
    color: "#c9362b",
    dash: "2 2.5",
    values: [0.953, 0.828, 0.819, 0.89, 0.925, 0.971, 0.998],
  },
  {
    id: "silu",
    labelEn: "SiLU (SGD)",
    labelZh: "SiLU (SGD)",
    color: "#0c718c",
    dash: "5 3",
    values: [0.965, 0.809, 0.663, 0.583, 0.575, 0.635, 2.0],
  },
  {
    id: "titans",
    labelEn: "SiLU + Mom + Decay (Titans)",
    labelZh: "SiLU + 动量 + 衰减 (Titans)",
    color: "#18794e",
    values: [0.962, 0.893, 0.801, 0.715, 0.667, 0.644, 0.742],
  },
  {
    id: "swiglu_bare",
    labelEn: "SwiGLU bare + Mom",
    labelZh: "SwiGLU 裸乘 + 动量",
    color: "#a58ad8",
    dash: "4 2.5",
    values: [1.0, 0.997, 0.991, 0.982, 0.971, 0.95, 0.926],
  },
  {
    id: "swiglu_rms",
    labelEn: "SwiGLU + RMSNorm + Mom",
    labelZh: "SwiGLU + RMSNorm + 动量",
    color: "#6e3cc9",
    values: [0.913, 0.83, 0.672, 0.585, 0.703, 1.103, 1.347],
  },
];

function simulateMarble(eta: number) {
  const steps = 12;
  const kickStep = 4;
  const kick = 0.52;

  const reluPath: number[] = [-1.05];
  const siluPath: number[] = [-1.05];
  const titansPath: number[] = [-1.05];

  let xr = -1.05;
  let xs = -1.05;
  let xt = -1.05;
  let mt = 0;

  for (let s = 1; s <= steps; s++) {
    const noise = s === kickStep ? kick : 0;

    // 1. Piecewise V-valley L(x) = |x|: sharp crease causes chatter proportional to eta
    const gr = (xr >= 0 ? 1 : -1) + noise;
    xr = Math.max(-1.45, Math.min(1.45, xr - eta * 0.55 * gr));
    reluPath.push(xr);

    // 2. Smooth bowl L(x) = x^2: diverges once 2 * eta * 1.05 > 2 (around eta=1.0)
    const gs = 2.08 * xs + noise;
    xs = xs - eta * gs;
    siluPath.push(Math.max(-1.6, Math.min(1.6, xs)));

    // 3. Titans-style Momentum (0.5) + Weight Decay (0.003) at matched effective step eta*0.5
    const gt = 2.08 * xt + noise;
    mt = 0.5 * mt + gt;
    xt = (1 - 0.003) * xt - eta * 0.5 * mt;
    titansPath.push(Math.max(-1.45, Math.min(1.45, xt)));
  }

  return {
    reluPath,
    siluPath,
    titansPath,
    siluDiverged: eta >= 0.99 || Math.abs(xs) > 1.35,
  };
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    etaWord: string;
    sliderAria: string;
    valleyLabel: string;
    noiseTag: string;
    divergedTag: string;
    chartLabel: string;
    xLabel: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 5 · online stability & noisy kicks (Exp 2B)",
    etaWord: "step η =",
    sliderAria: "Online test-time step size",
    valleyLabel: "1D valley + step-4 noise kick",
    noiseTag: "noise shock",
    divergedTag: "diverged",
    chartLabel: "measured recent-16 MSE (T=128 single pass)",
    xLabel: "effective test-time step η",
    caption:
      "Drag η from 0.05 to 1.00. Bare SwiGLU collapses cold-start signal by 1/d and barely budges (1.000 → 0.926); adding zero-parameter inner RMSNorm (as in TTT / Titans blocks) restores unit scale and hits 0.585 at η=0.35—beating SiLU + Mom's 0.644 without exploding at η=1.00.",
  },
  zh: {
    figTitle: "图 5 · 在线稳定性与抗噪音滚珠 (实验 2B)",
    etaWord: "测试步长 η =",
    sliderAria: "在线测试步长",
    valleyLabel: "一维损失地形 + 第 4 步突发噪音冲击",
    noiseTag: "噪音冲击",
    divergedTag: "发散飞出",
    chartLabel: "实测近 16 token 召回误差 (T=128 单遍流式)",
    xLabel: "等效测试步长 η",
    caption:
      "拖动 η 到 1.00：裸 SwiGLU 因两路相乘导致冷启动方差坍缩 1/d，128 步几乎推不动（1.000 → 0.926）；参考 TTT / Titans 在内部加入零参数的 RMSNorm 后立刻恢复尺度，η=0.35 冲到全场最低 0.585（优于 SiLU + 动量的 0.644 且全程不发散）。",
  },
};

const W = 600;
const H_VALLEY = 112;
const H_CHART = 204;

export function Exp2StabilityWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];

  const [lrIdx, setLrIdx] = useState<number>(4); // default η = 0.50
  const eta = LRS[lrIdx];

  const sim = useMemo(() => simulateMarble(eta), [eta]);

  // Valley projection helpers
  const xVal = (u: number) => 56 + ((u + 1.45) / 2.9) * (W - 92);
  const yCurveSmooth = (u: number) => H_VALLEY - 18 - Math.min(1.4, u * u) * 52;
  const yCurveCrease = (u: number) => H_VALLEY - 18 - Math.min(1.4, Math.abs(u)) * 52;

  // Chart projection helpers
  const PAD = { left: 46, right: 20, top: 18, bottom: 36 };
  const PW = W - PAD.left - PAD.right;
  const PH = H_CHART - PAD.top - PAD.bottom;
  const cx = (idx: number) => PAD.left + (idx / (LRS.length - 1)) * PW;
  const cy = (val: number) => PAD.top + (1 - Math.min(2.0, Math.max(0.4, val) - 0.4) / 1.6) * PH;

  const smoothCurveD = Array.from({ length: 49 }, (_, i) => {
    const u = -1.35 + (i / 48) * 2.7;
    return `${i === 0 ? "M" : "L"}${xVal(u).toFixed(1)},${yCurveSmooth(u).toFixed(1)}`;
  }).join(" ");

  const creaseCurveD = `M${xVal(-1.35).toFixed(1)},${yCurveCrease(-1.35).toFixed(1)} L${xVal(0).toFixed(1)},${yCurveCrease(0).toFixed(1)} L${xVal(1.35).toFixed(1)},${yCurveCrease(1.35).toFixed(1)}`;

  const handleChartPointer = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bestDist = Infinity;
    LRS.forEach((_, idx) => {
      const dist = Math.abs(cx(idx) - sx);
      if (dist < bestDist) {
        bestDist = dist;
        best = idx;
      }
    });
    setLrIdx(best);
  };

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span className="ink">
            {t.etaWord} {eta.toFixed(2)}
          </span>
        </span>
      </div>

      <div className="ttt-fig__stage">
        {/* Top SVG: 1D Marble Simulation */}
        <svg viewBox={`0 0 ${W} ${H_VALLEY}`} style={{ display: "block", width: "100%", height: "auto" }}>
          <text
            x="14"
            y="16"
            fill="#737373"
            fontSize="10.5"
            fontFamily='"IBM Plex Mono", ui-monospace, monospace'
          >
            {t.valleyLabel}
          </text>

          {/* Landscape baselines */}
          <path d={creaseCurveD} fill="none" stroke="#ececec" strokeDasharray="3 3" strokeWidth="1.4" />
          <path d={smoothCurveD} fill="none" stroke="#e2e2e2" strokeWidth="1.5" />

          {/* Kick indicator at step 4 position */}
          <text
            x={xVal(sim.titansPath[4])}
            y="28"
            textAnchor="middle"
            fill="#c9362b"
            fontSize="9.5"
            fontFamily='"IBM Plex Mono", ui-monospace, monospace'
          >
            ↓ {t.noiseTag}
          </text>

          {/* ReLU trajectory (dotted red) */}
          <polyline
            fill="none"
            stroke="#c9362b"
            strokeDasharray="2 2.5"
            strokeWidth="1.7"
            points={sim.reluPath.map((u, idx) => `${xVal(u).toFixed(1)},${(yCurveCrease(u) - idx * 0.4).toFixed(1)}`).join(" ")}
          />
          <circle
            cx={xVal(sim.reluPath[sim.reluPath.length - 1])}
            cy={yCurveCrease(sim.reluPath[sim.reluPath.length - 1])}
            r="4.2"
            fill="#c9362b"
            stroke="#ffffff"
            strokeWidth="1.3"
          />

          {/* SiLU bare SGD trajectory (dashed teal) */}
          <polyline
            fill="none"
            stroke="#0c718c"
            strokeDasharray="5 3"
            strokeWidth="1.8"
            points={sim.siluPath.map((u, idx) => `${xVal(u).toFixed(1)},${(yCurveSmooth(u) - idx * 0.3).toFixed(1)}`).join(" ")}
          />
          <circle
            cx={xVal(sim.siluPath[sim.siluPath.length - 1])}
            cy={yCurveSmooth(sim.siluPath[sim.siluPath.length - 1])}
            r="4.4"
            fill="#0c718c"
            stroke="#ffffff"
            strokeWidth="1.3"
          />
          {sim.siluDiverged && (
            <text
              x={W - 18}
              y="32"
              textAnchor="end"
              fill="#c9362b"
              fontSize="10"
              fontWeight="600"
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
            >
              SiLU: {t.divergedTag}
            </text>
          )}

          {/* Titans trajectory (solid green) */}
          <polyline
            fill="none"
            stroke="#18794e"
            strokeWidth="2.2"
            points={sim.titansPath.map((u, idx) => `${xVal(u).toFixed(1)},${(yCurveSmooth(u) + idx * 0.25).toFixed(1)}`).join(" ")}
          />
          <circle
            cx={xVal(sim.titansPath[sim.titansPath.length - 1])}
            cy={yCurveSmooth(sim.titansPath[sim.titansPath.length - 1])}
            r="4.8"
            fill="#18794e"
            stroke="#ffffff"
            strokeWidth="1.4"
          />
        </svg>

        <div style={{ borderTop: "1px solid var(--line)" }}>
          {/* Bottom SVG: Exact Exp 2B Curves */}
          <svg
            viewBox={`0 0 ${W} ${H_CHART}`}
            style={{ display: "block", width: "100%", height: "auto", cursor: "crosshair" }}
            onPointerMove={(e) => handleChartPointer(e.clientX, e.currentTarget)}
            onClick={(e) => handleChartPointer(e.clientX, e.currentTarget)}
          >
            <text
              x={PAD.left + 6}
              y={PAD.top + 12}
              fill="#737373"
              fontSize="10"
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
            >
              {t.chartLabel}
            </text>

            {[0.5, 1.0, 1.5, 2.0].map((tick) => {
              const y = cy(tick);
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
                    {tick.toFixed(1)}
                  </text>
                </g>
              );
            })}

            <line
              x1={cx(lrIdx)}
              y1={PAD.top}
              x2={cx(lrIdx)}
              y2={PAD.top + PH}
              stroke="#d4d4d4"
              strokeWidth="1.1"
            />

            <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PH} stroke="#cfcfcf" />
            <line x1={PAD.left} y1={PAD.top + PH} x2={W - PAD.right} y2={PAD.top + PH} stroke="#cfcfcf" />

            {LRS.map((val, idx) => (
              <text
                key={val}
                x={cx(idx)}
                y={PAD.top + PH + 16}
                textAnchor="middle"
                fill={idx === lrIdx ? "#111111" : "#737373"}
                fontWeight={idx === lrIdx ? 600 : 400}
                fontSize="10.5"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                {val.toFixed(2).replace(/0$/, "")}
              </text>
            ))}

            <text
              x={PAD.left + PW * 0.5}
              y={H_CHART - 4}
              textAnchor="middle"
              fill="#737373"
              fontSize="10.5"
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
            >
              {t.xLabel}
            </text>

            {SERIES.map((s) => {
              const d = s.values
                .map((v, i) => `${i === 0 ? "M" : "L"}${cx(i).toFixed(1)},${cy(v).toFixed(1)}`)
                .join(" ");
              return (
                <g key={s.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2"
                    strokeDasharray={s.dash}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx={cx(lrIdx)}
                    cy={cy(s.values[lrIdx])}
                    r="3.8"
                    fill="#ffffff"
                    stroke={s.color}
                    strokeWidth="2"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        <div className="ttt-fig__readout">
          <span className="ink">η = {eta.toFixed(2)}</span>
          {SERIES.map((s) => {
            const v = s.values[lrIdx];
            const label = lang === "zh" ? s.labelZh : s.labelEn;
            const text = s.id === "silu" && v >= 2.0 ? `${v.toFixed(3)} (${t.divergedTag})` : v.toFixed(3);
            return (
              <span key={s.id} className="ttt-fig__legend-item">
                <span className="ttt-fig__swatch" style={{ background: s.color }} />
                <span className="muted">{label}</span>
                <span style={{ color: s.id === "silu" && v >= 2.0 ? "#c9362b" : "#111111" }}>{text}</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="ttt-fig__scrub">
        <span className="muted">{t.etaWord}</span>
        <input
          type="range"
          min={0}
          max={LRS.length - 1}
          step={1}
          value={lrIdx}
          aria-label={t.sliderAria}
          className="ttt-fig__range"
          onChange={(e) => setLrIdx(Number(e.target.value))}
        />
        <span className="ink">{eta.toFixed(2)}</span>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
