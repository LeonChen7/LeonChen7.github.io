import { useEffect, useMemo, useRef, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type MetricTab = "alignment" | "sweep";

// Exact checkpoints measured in experiments/mone/mone_mechanism.py (d=16, h=32, T=16, S=32, eta=2.0, beta=0.7)
const CHECKPOINTS = [
  { s: 0, cosOff: null, cosOn: null, outOff: 0.1357, outOn: 0.1357 },
  { s: 2, cosOff: 0.4338, cosOn: 0.4179, outOff: 0.1411, outOn: 0.139 },
  { s: 4, cosOff: 0.6495, cosOn: 0.6479, outOff: 0.1485, outOn: 0.1429 },
  { s: 8, cosOff: 0.6695, cosOn: 0.6794, outOff: 0.1733, outOn: 0.1563 },
  { s: 12, cosOff: 0.694, cosOn: 0.71, outOff: 0.1823, outOn: 0.1602 },
  { s: 16, cosOff: 0.6123, cosOn: 0.6519, outOff: 0.1983, outOn: 0.1659 },
  { s: 20, cosOff: 0.533, cosOn: 0.6629, outOff: 0.3068, outOn: 0.1905 },
  { s: 24, cosOff: 0.4719, cosOn: 0.6515, outOff: 0.3914, outOn: 0.2007 },
  { s: 28, cosOff: 0.3179, cosOn: 0.5802, outOff: 0.4879, outOn: 0.1997 },
  { s: 32, cosOff: 0.5233, cosOn: 0.6421, outOff: 0.3979, outOn: 0.2058 },
];

// Exact step-size sweep measured in experiments/mone/mone_mechanism.py (S=32, beta=0.7)
const ETA_SWEEP = [
  { eta: 0.5, cosOff: 0.334, cosOn: 0.3534, outOff: 0.1529, outOn: 0.1463 },
  { eta: 1.0, cosOff: 0.4765, cosOn: 0.5359, outOff: 0.19, outOn: 0.1631 },
  { eta: 2.0, cosOff: 0.5233, cosOn: 0.6421, outOff: 0.3979, outOn: 0.2058 },
  { eta: 3.0, cosOff: 0.3674, cosOn: 0.6192, outOff: 7.2896, outOn: 0.244 },
];

const TOTAL_STEPS = 12;

interface CircleState {
  step: number;
  x: number;
  y: number;
  norm: number;
  activeTargetIdx: number;
}

const TARGET_ANGLES = [0.22, 1.35, 2.55, 3.85];

function simulateUnitCircle(renorm: boolean): CircleState[] {
  let wx = Math.cos(-0.65);
  let wy = Math.sin(-0.65);
  let mx = 0;
  let my = 0;
  const eta = 0.28;
  const beta = 0.55;

  const states: CircleState[] = [
    { step: 0, x: wx, y: wy, norm: 1.0, activeTargetIdx: 0 },
  ];

  for (let s = 1; s <= TOTAL_STEPS; s++) {
    const tIdx = Math.min(3, Math.floor((s - 1) / 3));
    const tx = Math.cos(TARGET_ANGLES[tIdx]);
    const ty = Math.sin(TARGET_ANGLES[tIdx]);

    // -nabla_w (-v^T w) = +v
    mx = beta * mx + tx;
    my = beta * my + ty;
    wx = wx + eta * mx;
    wy = wy + eta * my;

    if (renorm) {
      const n = Math.hypot(wx, wy) || 1;
      wx /= n;
      wy /= n;
    }

    states.push({
      step: s,
      x: wx,
      y: wy,
      norm: Math.hypot(wx, wy),
      activeTargetIdx: tIdx,
    });
  }
  return states;
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    renormOn: string;
    renormOff: string;
    play: string;
    pause: string;
    replay: string;
    stepWord: string;
    scrubAria: string;
    tabAlign: string;
    tabSweep: string;
    sphereHintOn: string;
    sphereHintOff: string;
    alignTitle: string;
    sweepTitle: string;
    legendOn: string;
    legendOff: string;
    footNorm: string;
    footData: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 2 · negative inner product on a hypersphere",
    renormOn: "L₂ renorm: ON",
    renormOff: "L₂ renorm: OFF",
    play: "play",
    pause: "pause",
    replay: "replay",
    stepWord: "step",
    scrubAria: "Scrub update step",
    tabAlign: "needle cos (s=0..32)",
    tabSweep: "step sweep (η=0.5..3.0)",
    sphereHintOn: "stays on ‖w‖ = 1 · pure rotation",
    sphereHintOff: "radial runaway · leaves unit circle",
    alignTitle: "mean needle cosine (d=16, h=32 SwiGLU, η=2.0)",
    sweepTitle: "raw ‖M(k)‖ explosion vs. η (OFF hits 7.29 at η=3.0)",
    legendOn: "L₂ renorm ON",
    legendOff: "L₂ renorm OFF",
    footNorm: "2D toy ‖w‖:",
    footData: "NumPy SwiGLU (η=2.0, s=32): cos 0.642 (ON) vs 0.523 (OFF); at η=3.0, raw ‖M(k)‖ hits 7.29 (OFF) vs 0.244 (ON)",
    caption:
      "Left: under ℓ = -vᵀw, gradients have no zero-residual equilibrium. Without L₂ renormalization (OFF), weights march radially outward; channel-wise L₂ renormalization (ON) projects every update back onto the sphere so writes only rotate directions. Right: exact measurements from our d=16, h=32 NumPy SwiGLU verification.",
  },
  zh: {
    figTitle: "图 2 · 负内积与超球面上的旋转",
    renormOn: "L₂ 重归一化：开",
    renormOff: "L₂ 重归一化：关",
    play: "播放",
    pause: "暂停",
    replay: "重放",
    stepWord: "步数",
    scrubAria: "拖动更新步数",
    tabAlign: "捞针余弦 (s=0..32)",
    tabSweep: "步长爆炸测试 (η=0.5..3.0)",
    sphereHintOn: "锁定 ‖w‖ = 1 · 纯球面旋转",
    sphereHintOff: "径向失控 · 冲出单位圆",
    alignTitle: "已写入针的平均余弦相似度 (d=16, h=32 SwiGLU, η=2.0)",
    sweepTitle: "原始输出模长 ‖M(k)‖ 随步长变化 (关在 η=3.0 飙至 7.29)",
    legendOn: "L₂ 重归一化 开",
    legendOff: "L₂ 重归一化 关",
    footNorm: "2D 示意 ‖w‖：",
    footData: "NumPy SwiGLU 实测 (η=2.0, s=32)：cos 0.642 (开) vs 0.523 (关)；η=3.0 时原始模长 7.29 (关) vs 0.244 (开)",
    caption:
      "左图：在负内积损失 ℓ = -vᵀw 下没有零残差平衡点。不加 L₂ 重归一化（关）时权重沿径向一路狂飙；加上通道级 L₂ 重归一化（开）把每次更新拉回超球面，写作严格退化为方向旋转。右图：d=16、h=32 纯 NumPy SwiGLU 机制脚本的真实测量值。",
  },
};

export function MoNeSphereWidget() {
  const { lang } = useBlogLang();
  const c = COPY[lang];

  const [renorm, setRenorm] = useState(true);
  const [step, setStep] = useState(8);
  const [tab, setTab] = useState<MetricTab>("alignment");
  const [playing, setPlaying] = useState(false);

  const pathOn = useMemo(() => simulateUnitCircle(true), []);
  const pathOff = useMemo(() => simulateUnitCircle(false), []);
  const activePath = renorm ? pathOn : pathOff;
  const clampedStep = Math.max(0, Math.min(TOTAL_STEPS, step));
  const current = activePath[clampedStep] ?? activePath[0];

  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    let start: number | null = null;
    const duration = 2200;

    const tick = (now: number) => {
      if (start === null) start = now;
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      const nextStep = Math.round(p * TOTAL_STEPS);
      setStep(nextStep);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setPlaying(false);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing]);

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else {
      if (clampedStep >= TOTAL_STEPS) setStep(0);
      setPlaying(true);
    }
  };

  // Left unit circle SVG coords: center (110, 108), unit radius = 44 (allows up to 2.25R visible before clip)
  const cx = 110;
  const cy = 108;
  const R = 44;
  const maxVisibleR = 2.15;
  const clampPoint = (x: number, y: number) => {
    const r = Math.hypot(x, y);
    const scale = r > maxVisibleR ? maxVisibleR / r : 1;
    return {
      px: cx + x * scale * R,
      py: cy - y * scale * R,
      clipped: r > maxVisibleR,
    };
  };

  const curPt = clampPoint(current.x, current.y);
  const polyPoints = activePath
    .slice(0, clampedStep + 1)
    .map((st) => {
      const pt = clampPoint(st.x, st.y);
      return `${pt.px.toFixed(1)},${pt.py.toFixed(1)}`;
    })
    .join(" ");

  // Right chart coordinates
  const cw = 300;
  const ch = 186;
  const padL = 34;
  const padR = 12;
  const padT = 22;
  const padB = 26;
  const plotW = cw - padL - padR;
  const plotH = ch - padT - padB;

  const accent = renorm ? "#0c718c" : "#b44c2e";

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{c.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span>
            {c.footNorm}{" "}
            <strong style={{ color: accent }}>{current.norm.toFixed(3)}×</strong>
          </span>
        </span>
      </div>

      <div className="ttt-fig__stage">
        <div className="ttt-split">
          {/* Left: 2D unit-circle rotation vs radial runaway */}
          <div className="ttt-split__left">
            <svg
              viewBox="0 0 220 216"
              width="216"
              height="212"
              role="img"
              aria-label={renorm ? c.sphereHintOn : c.sphereHintOff}
            >
              <defs>
                <marker
                  id="mone-vec-arrow"
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M 0 1 L 7 4 L 0 7 z" fill={accent} />
                </marker>
              </defs>

              {/* Axes & outer 2R reference */}
              <circle cx={cx} cy={cy} r={R * 2} fill="none" stroke="#ececec" strokeDasharray="3 3" />
              <line x1={12} y1={cy} x2={208} y2={cy} stroke="#e2e2e2" strokeWidth="1" />
              <line x1={cx} y1={12} x2={cx} y2={204} stroke="#e2e2e2" strokeWidth="1" />

              {/* Unit sphere ||w|| = 1 */}
              <circle cx={cx} cy={cy} r={R} fill="none" stroke="#999999" strokeWidth="1.2" />
              <text x={cx + R + 4} y={cy - 4} fill="#888888" fontSize="9">
                ‖w‖=1
              </text>

              {/* Target vectors around unit circle */}
              {TARGET_ANGLES.map((ang, i) => {
                const tx = cx + Math.cos(ang) * R;
                const ty = cy - Math.sin(ang) * R;
                const isCur = i === current.activeTargetIdx && clampedStep > 0;
                return (
                  <g key={i}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={tx}
                      y2={ty}
                      stroke={isCur ? "#111111" : "#cccccc"}
                      strokeDasharray="2.5 2.5"
                      strokeWidth={isCur ? "1.3" : "1"}
                    />
                    <circle
                      cx={tx}
                      cy={ty}
                      r={isCur ? 3.8 : 2.6}
                      fill={isCur ? "#111111" : "#bbbbbb"}
                    />
                    <text
                      x={cx + Math.cos(ang) * (R + 13)}
                      y={cy - Math.sin(ang) * (R + 13) + 3}
                      textAnchor="middle"
                      fill={isCur ? "#111111" : "#999999"}
                      fontSize="8.5"
                    >
                      v{i + 1}
                    </text>
                  </g>
                );
              })}

              {/* Trajectory */}
              {clampedStep > 0 && (
                <polyline
                  points={polyPoints}
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.5"
                  opacity="0.7"
                />
              )}
              {activePath.slice(0, clampedStep + 1).map((st, idx) => {
                const pt = clampPoint(st.x, st.y);
                return (
                  <circle
                    key={idx}
                    cx={pt.px}
                    cy={pt.py}
                    r={idx === clampedStep ? 4.2 : 2}
                    fill={accent}
                    opacity={idx === clampedStep ? 1 : 0.45}
                  />
                );
              })}

              {/* Current weight vector arrow */}
              <line
                x1={cx}
                y1={cy}
                x2={curPt.px}
                y2={curPt.py}
                stroke={accent}
                strokeWidth="2"
                markerEnd="url(#mone-vec-arrow)"
              />
              {curPt.clipped && (
                <text x={curPt.px} y={curPt.py - 8} textAnchor="middle" fill="#b44c2e" fontSize="8.5" fontWeight="600">
                  {current.norm.toFixed(2)}× (clipped)
                </text>
              )}
            </svg>
            <div className="ttt-split__hint" style={{ color: accent }}>
              {renorm ? c.sphereHintOn : c.sphereHintOff}
            </div>
          </div>

          {/* Right: Exact measured charts from experiments/mone/mone_mechanism.py */}
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: "12px",
                marginBottom: "6px",
                fontFamily: "var(--mono)",
                fontSize: "11px",
              }}
            >
              <button
                type="button"
                className={tab === "alignment" ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
                onClick={() => setTab("alignment")}
              >
                {c.tabAlign}
              </button>
              <button
                type="button"
                className={tab === "sweep" ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
                onClick={() => setTab("sweep")}
              >
                {c.tabSweep}
              </button>
            </div>

            <svg
              viewBox={`0 0 ${cw} ${ch}`}
              width="100%"
              role="img"
              aria-label={tab === "alignment" ? c.alignTitle : c.sweepTitle}
            >
              <text x={padL} y="13" fill="#666666" fontSize="9.2">
                {tab === "alignment" ? c.alignTitle : c.sweepTitle}
              </text>

              {/* Frame */}
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#cccccc" />
              <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#cccccc" />

              {tab === "alignment" ? (
                <g>
                  {/* Y gridlines for cosine 0.25, 0.50, 0.75 */}
                  {[0.25, 0.5, 0.75].map((yv) => {
                    const py = padT + plotH - ((yv - 0.15) / 0.65) * plotH;
                    return (
                      <g key={yv}>
                        <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke="#f0f0f0" />
                        <text x={padL - 4} y={py + 3} textAnchor="end" fill="#888888" fontSize="8.5">
                          {yv.toFixed(2)}
                        </text>
                      </g>
                    );
                  })}
                  {/* X ticks */}
                  {[2, 8, 16, 24, 32].map((sv) => {
                    const px = padL + (sv / 32) * plotW;
                    return (
                      <text
                        key={sv}
                        x={px}
                        y={padT + plotH + 13}
                        textAnchor="middle"
                        fill="#888888"
                        fontSize="8.5"
                      >
                        s={sv}
                      </text>
                    );
                  })}

                  {/* OFF polyline */}
                  <polyline
                    points={CHECKPOINTS.filter((p) => p.cosOff !== null)
                      .map((p) => {
                        const px = padL + (p.s / 32) * plotW;
                        const py = padT + plotH - (((p.cosOff as number) - 0.15) / 0.65) * plotH;
                        return `${px.toFixed(1)},${py.toFixed(1)}`;
                      })
                      .join(" ")}
                    fill="none"
                    stroke="#b44c2e"
                    strokeWidth="1.6"
                    strokeDasharray="4 2.5"
                  />

                  {/* ON polyline */}
                  <polyline
                    points={CHECKPOINTS.filter((p) => p.cosOn !== null)
                      .map((p) => {
                        const px = padL + (p.s / 32) * plotW;
                        const py = padT + plotH - (((p.cosOn as number) - 0.15) / 0.65) * plotH;
                        return `${px.toFixed(1)},${py.toFixed(1)}`;
                      })
                      .join(" ")}
                    fill="none"
                    stroke="#0c718c"
                    strokeWidth="2"
                  />

                  {/* Final callout points at s=32 */}
                  <circle
                    cx={padL + plotW}
                    cy={padT + plotH - ((0.6421 - 0.15) / 0.65) * plotH}
                    r="3.2"
                    fill="#0c718c"
                  />
                  <text
                    x={padL + plotW - 4}
                    y={padT + plotH - ((0.6421 - 0.15) / 0.65) * plotH - 6}
                    textAnchor="end"
                    fill="#0c718c"
                    fontSize="9"
                    fontWeight="600"
                  >
                    0.642
                  </text>
                  <circle
                    cx={padL + plotW}
                    cy={padT + plotH - ((0.5233 - 0.15) / 0.65) * plotH}
                    r="3.2"
                    fill="#b44c2e"
                  />
                  <text
                    x={padL + plotW - 4}
                    y={padT + plotH - ((0.5233 - 0.15) / 0.65) * plotH + 12}
                    textAnchor="end"
                    fill="#b44c2e"
                    fontSize="9"
                    fontWeight="600"
                  >
                    0.523
                  </text>
                </g>
              ) : (
                <g>
                  {/* Bar comparison for raw ||M(k)|| at eta=0.5, 1.0, 2.0, 3.0 */}
                  {[0.5, 2.0, 5.0, 7.5].map((yv) => {
                    const py = padT + plotH - (yv / 8.0) * plotH;
                    return (
                      <g key={yv}>
                        <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke="#f0f0f0" />
                        <text x={padL - 4} y={py + 3} textAnchor="end" fill="#888888" fontSize="8.5">
                          {yv.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                  {ETA_SWEEP.map((row, idx) => {
                    const gx = padL + ((idx + 0.5) / ETA_SWEEP.length) * plotW;
                    const hOff = Math.max(2, (row.outOff / 8.0) * plotH);
                    const hOn = Math.max(2, (row.outOn / 8.0) * plotH);
                    return (
                      <g key={row.eta}>
                        <rect
                          x={gx - 13}
                          y={padT + plotH - hOff}
                          width="11"
                          height={hOff}
                          fill="#b44c2e"
                          opacity="0.85"
                        />
                        <rect
                          x={gx + 2}
                          y={padT + plotH - hOn}
                          width="11"
                          height={hOn}
                          fill="#0c718c"
                        />
                        <text x={gx - 7} y={padT + plotH - hOff - 4} textAnchor="middle" fill="#b44c2e" fontSize="8">
                          {row.outOff.toFixed(2)}
                        </text>
                        <text x={gx + 8} y={padT + plotH - hOn - 4} textAnchor="middle" fill="#0c718c" fontSize="8">
                          {row.outOn.toFixed(2)}
                        </text>
                        <text x={gx} y={padT + plotH + 13} textAnchor="middle" fill="#666666" fontSize="8.5">
                          η={row.eta.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </svg>
          </div>
        </div>

        <div className="ttt-fig__readout">
          <span className="ttt-fig__legend-item">
            <span className="ttt-fig__swatch" style={{ background: "#0c718c" }} />
            <span>{c.legendOn}</span>
          </span>
          <span className="ttt-fig__legend-item">
            <span className="ttt-fig__swatch" style={{ background: "#b44c2e" }} />
            <span>{c.legendOff}</span>
          </span>
          <span className="muted">{c.footData}</span>
        </div>
      </div>

      <div className="ttt-fig__scrub">
        <button
          type="button"
          className="ttt-fig__btn ttt-fig__btn--action"
          onClick={handleTogglePlay}
        >
          {playing ? c.pause : clampedStep >= TOTAL_STEPS ? c.replay : c.play}
        </button>
        <input
          type="range"
          min={0}
          max={TOTAL_STEPS}
          step={1}
          value={clampedStep}
          aria-label={c.scrubAria}
          className="ttt-fig__range"
          onChange={(e) => {
            setPlaying(false);
            setStep(Number(e.target.value));
          }}
        />
        <span className="muted">
          {c.stepWord} {clampedStep}/{TOTAL_STEPS}
        </span>
      </div>

      <div className="ttt-fig__bar">
        <div className="ttt-fig__group">
          <button
            type="button"
            className={renorm ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
            onClick={() => setRenorm(true)}
          >
            {c.renormOn}
          </button>
          <button
            type="button"
            className={!renorm ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
            onClick={() => setRenorm(false)}
          >
            {c.renormOff}
          </button>
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{c.caption}</figcaption>
    </figure>
  );
}
