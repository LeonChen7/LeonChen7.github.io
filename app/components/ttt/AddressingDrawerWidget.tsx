import { useMemo, useRef, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type ArchId = "linear" | "relu" | "silu" | "swiglu";

const N_ROWS = 16;

// Semantic sector centers around the unit circle
const SECTORS: Record<BlogLang, { angle: number; label: string }[]> = {
  en: [
    { angle: 0.35, label: "auth" },
    { angle: 1.9, label: "db" },
    { angle: 3.5, label: "ui" },
    { angle: 5.05, label: "billing" },
  ],
  zh: [
    { angle: 0.35, label: "鉴权" },
    { angle: 1.9, label: "数据库" },
    { angle: 3.5, label: "界面" },
    { angle: 5.05, label: "计费" },
  ],
};

// Fixed directional weights w1_j around the unit circle + threshold bias b_j = -0.35
const ROW_ANGLES = Array.from({ length: N_ROWS }, (_, j) => (j / N_ROWS) * Math.PI * 2 + 0.12);
const LINEAR_RESIDUAL = Array.from({ length: N_ROWS }, (_, j) => 0.55 + 0.45 * Math.cos(j * 1.7 + 0.4));

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    activeWord: string;
    arches: Record<ArchId, string>;
    locked: string;
    hint: string;
    exp2aTitle: string;
    exp2aText: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 4 · local routing via σ'(W₁kₜ)",
    activeWord: "rows > 10% max",
    arches: {
      linear: "linear",
      relu: "ReLU (hard locks)",
      silu: "SiLU (soft ripples)",
      swiglu: "SwiGLU (gated)",
    },
    locked: "locked (0.00)",
    hint: "click or drag circle to aim kₜ",
    exp2aTitle: "Exp 2A (d=32, +1 write):",
    exp2aText:
      "Linear 87.5% rows (+0.026) · ReLU 28.1% (+0.115) · SiLU 84.4% (+0.234) · SwiGLU 40.6% (+0.065)",
    caption:
      "Backprop multiplies each row's update by its gate derivative. ReLU mechanically locks inactive drawers; SwiGLU multiplies SiLU'(z_g) by a second linear projection u, slicing active rows from 84.4% down to 40.6% and cutting old-memory interference more than 3× vs. bare SiLU (Exp 2A).",
  },
  zh: {
    figTitle: "图 4 · 激活导数 σ'(W₁kₜ) 变成“带锁抽屉”",
    activeWord: "活跃行 (>10% 峰值)",
    arches: {
      linear: "线性全局更新",
      relu: "ReLU（硬锁死）",
      silu: "SiLU（软波纹）",
      swiglu: "SwiGLU（双路门控）",
    },
    locked: "锁死 (0.00)",
    hint: "点击或拖动圆盘调整写入方向 kₜ",
    exp2aTitle: "实验 2A (d=32, 单步写入):",
    exp2aText:
      "Linear 87.5% 行 (+0.026) · ReLU 28.1% (+0.115) · SiLU 84.4% (+0.234) · SwiGLU 40.6% (+0.065)",
    caption:
      "反向传播会给第一层每一行乘上激活导数：ReLU 硬锁死未命中抽屉，SiLU 仍有较多尾迹；而 SwiGLU 将 SiLU'(z_g) 与第二条线性支路 u 相乘，把活跃行从 SiLU 的 84.4% 压低到 40.6%，单步旧记忆干扰从 +0.234 骤降到 +0.065（实验 2A）。",
  },
};

function siluDeriv(z: number): number {
  const s = 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));
  return s + z * s * (1 - s);
}

export function AddressingDrawerWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];

  const [arch, setArch] = useState<ArchId>("relu");
  const [theta, setTheta] = useState<number>(0.35);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  const rowMags = useMemo(() => {
    const k1 = Math.cos(theta);
    const k2 = Math.sin(theta);
    const raw = ROW_ANGLES.map((ang, j) => {
      if (arch === "linear") {
        // Dense rank-1 outer product: error_j * k_t
        return LINEAR_RESIDUAL[j];
      }
      const proj = Math.cos(ang) * k1 + Math.sin(ang) * k2 - 0.32;
      if (arch === "relu") {
        const da = proj > 0 ? 1 : 0;
        return da * (0.65 + 0.35 * Math.cos(ang - theta));
      }
      if (arch === "swiglu") {
        const dg = Math.abs(siluDeriv(2.4 * proj));
        const uGate = Math.max(0, 0.65 * (Math.cos(ang) * k1 + Math.sin(ang) * k2) + 0.35);
        return dg * uGate;
      }
      const da = Math.abs(siluDeriv(2.4 * proj));
      return da * (0.65 + 0.35 * Math.abs(Math.cos(ang - theta)));
    });
    const peak = Math.max(1e-6, ...raw);
    return raw.map((v) => v / peak);
  }, [arch, theta]);

  const activeCount = rowMags.filter((v) => v > 0.1).length;
  const activePct = ((activeCount / N_ROWS) * 100).toFixed(1);

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = -(clientY - cy); // math y up
    if (Math.hypot(dx, dy) > 4) {
      setTheta(Math.atan2(dy, dx));
    }
  };

  const C = 105;
  const R = 74;
  const kx = C + R * Math.cos(theta);
  const ky = C - R * Math.sin(theta);

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span style={{ color: activeCount <= 6 ? "#0c718c" : "#111111" }}>
            {activeCount}/{N_ROWS} ({activePct}%) {t.activeWord}
          </span>
        </span>
      </div>

      <div className="ttt-fig__stage">
        <div className="ttt-split">
          <div className="ttt-split__left">
            <svg
              ref={svgRef}
              viewBox="0 0 210 210"
              style={{ display: "block", width: "100%", maxWidth: 210, height: "auto", touchAction: "none", cursor: "pointer" }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingRef.current = true;
                updateAngleFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) updateAngleFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
            >
              <circle cx={C} cy={C} r={R} fill="none" stroke="#e2e2e2" strokeDasharray="3 3" strokeWidth="1" />

              {/* Sector labels */}
              {SECTORS[lang].map((sec) => {
                const lx = C + (R + 17) * Math.cos(sec.angle);
                const ly = C - (R + 17) * Math.sin(sec.angle);
                return (
                  <text
                    key={sec.label}
                    x={lx}
                    y={ly + 3.5}
                    textAnchor="middle"
                    fill="#737373"
                    fontSize="10"
                    fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                  >
                    {sec.label}
                  </text>
                );
              })}

              {/* 16 drawer directions */}
              {ROW_ANGLES.map((ang, j) => {
                const mag = rowMags[j];
                const isActive = mag > 0.1;
                const rOuter = 20 + mag * (R - 24);
                const x1 = C + 14 * Math.cos(ang);
                const y1 = C - 14 * Math.sin(ang);
                const x2 = C + rOuter * Math.cos(ang);
                const y2 = C - rOuter * Math.sin(ang);
                return (
                  <g key={j}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isActive ? "#0c718c" : "#e5e5e5"}
                      strokeWidth={isActive ? 2.4 : 1.1}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={C + (R - 2) * Math.cos(ang)}
                      cy={C - (R - 2) * Math.sin(ang)}
                      r={isActive ? 2.6 : 1.6}
                      fill={isActive ? "#0c718c" : "#d4d4d4"}
                    />
                  </g>
                );
              })}

              {/* Incoming token ray k_t */}
              <line x1={C} y1={C} x2={kx} y2={ky} stroke="#111111" strokeWidth="1.6" />
              <circle cx={C} cy={C} r="3" fill="#ffffff" stroke="#111111" strokeWidth="1.4" />
              <circle cx={kx} cy={ky} r="5.5" fill="#111111" stroke="#ffffff" strokeWidth="1.5" />
              <text
                x={kx + 8 * Math.cos(theta)}
                y={ky - 8 * Math.sin(theta) + 3.5}
                textAnchor="middle"
                fill="#111111"
                fontWeight="600"
                fontSize="10.5"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                kₜ
              </text>
            </svg>
            <div className="muted ttt-split__hint">{t.hint}</div>
          </div>

          <div className="ttt-split__right">
            <div className="ttt-rows">
              {rowMags.map((mag, j) => {
                const isLocked = mag <= 0.005;
                const isActive = mag > 0.1;
                return (
                  <div key={j} className="ttt-rows__item">
                    <span className="ttt-rows__idx">r{j.toString().padStart(2, "0")}</span>
                    <div className="ttt-rows__bar-wrap">
                      <div
                        className="ttt-rows__bar"
                        style={{
                          width: `${(mag * 100).toFixed(1)}%`,
                          background: isActive ? "#0c718c" : "#cfcfcf",
                        }}
                      />
                    </div>
                    <span className={isLocked ? "muted ttt-rows__num" : "ink ttt-rows__num"}>
                      {isLocked ? t.locked : mag.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="ttt-fig__readout">
          <span className="ink">{t.exp2aTitle}</span>
          <span className="muted">{t.exp2aText}</span>
        </div>
      </div>

      <div className="ttt-fig__bar">
        <div className="ttt-fig__group" role="group" aria-label="Activation gate">
          {(["linear", "relu", "silu", "swiglu"] as ArchId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={arch === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={arch === id}
              onClick={() => setArch(id)}
            >
              {t.arches[id]}
            </button>
          ))}
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
