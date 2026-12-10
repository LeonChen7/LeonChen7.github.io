import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type DagMode = "minibatch" | "linear";
type ModelArch = "swiglu_rms" | "silu" | "swiglu_bare";

interface Exp3Row {
  b: number;
  ms: number;
  speedup: number;
  mse: number;
}

// Exact measured numbers from experiments/ttt/ttt_experiments.py (T=512, d=32, 12-run median)
const EXP3_TABLES: Record<ModelArch, { params: string; accent: string; rows: Exp3Row[] }> = {
  swiglu_rms: {
    params: "h=43 · 4214p",
    accent: "#6e3cc9",
    rows: [
      { b: 1, ms: 28.57, speedup: 1.0, mse: 0.4372 },
      { b: 2, ms: 14.35, speedup: 1.99, mse: 0.4497 },
      { b: 4, ms: 8.49, speedup: 3.36, mse: 0.4991 },
      { b: 8, ms: 4.77, speedup: 5.99, mse: 0.5737 },
      { b: 16, ms: 2.66, speedup: 10.73, mse: 0.6557 },
      { b: 32, ms: 1.55, speedup: 18.39, mse: 0.7899 },
      { b: 64, ms: 1.02, speedup: 27.96, mse: 0.8828 },
      { b: 128, ms: 0.8, speedup: 35.84, mse: 0.9345 },
    ],
  },
  silu: {
    params: "h=64 · 4160p",
    accent: "#0c718c",
    rows: [
      { b: 1, ms: 14.66, speedup: 1.0, mse: 0.7198 },
      { b: 2, ms: 7.39, speedup: 1.98, mse: 0.7061 },
      { b: 4, ms: 4.47, speedup: 3.28, mse: 0.7077 },
      { b: 8, ms: 2.51, speedup: 5.84, mse: 0.7331 },
      { b: 16, ms: 1.49, speedup: 9.83, mse: 0.7745 },
      { b: 32, ms: 0.97, speedup: 15.14, mse: 0.8841 },
      { b: 64, ms: 0.71, speedup: 20.61, mse: 1.0322 },
      { b: 128, ms: 0.57, speedup: 25.84, mse: 1.1556 },
    ],
  },
  swiglu_bare: {
    params: "h=43 · 4214p",
    accent: "#7a63a8",
    rows: [
      { b: 1, ms: 19.29, speedup: 1.0, mse: 0.7555 },
      { b: 2, ms: 9.36, speedup: 2.06, mse: 0.8284 },
      { b: 4, ms: 5.36, speedup: 3.6, mse: 0.887 },
      { b: 8, ms: 2.85, speedup: 6.77, mse: 0.9284 },
      { b: 16, ms: 1.73, speedup: 11.18, mse: 0.9557 },
      { b: 32, ms: 1.07, speedup: 18.08, mse: 0.9841 },
      { b: 64, ms: 0.73, speedup: 26.32, mse: 0.9973 },
      { b: 128, ms: 0.59, speedup: 32.57, mse: 1.0045 },
    ],
  },
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    modes: Record<DagMode, string>;
    arches: Record<ModelArch, string>;
    dagLinearTitle: string;
    dagMiniTitle: (b: number, steps: number, archLabel: string) => string;
    staleLabel: string;
    syncLabel: string;
    chartTitle: string;
    xLabel: string;
    sliderWord: string;
    sliderAria: string;
    readoutChunk: string;
    readoutSpeedup: string;
    readoutMse: string;
    readoutSyncs: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 6 · parallel scan vs. mini-batch TTT (Exp 3)",
    modes: {
      minibatch: "mini-batch TTT",
      linear: "linear tree O(log T)",
    },
    arches: {
      swiglu_rms: "SwiGLU + RMSNorm",
      silu: "TTT-MLP (SiLU)",
      swiglu_bare: "SwiGLU (bare)",
    },
    dagLinearTitle: "Linear RNN / DeltaNet · associative matrix transitions → O(log T) tree",
    dagMiniTitle: (b, steps, archLabel) =>
      `${archLabel} (b=${b}) · parallel inside chunk, ${steps} sequential W updates across T=512`,
    staleLabel: "frozen W during chunk (staleness)",
    syncLabel: "sync W",
    chartTitle: "measured speedup vs. online query MSE (T=512, 64 keys, ~4.2k params)",
    xLabel: "chunk size b (tokens per Wₜ update)",
    sliderWord: "chunk b =",
    sliderAria: "Mini-batch chunk size b",
    readoutChunk: "chunk b",
    readoutSpeedup: "speedup",
    readoutMse: "online MSE",
    readoutSyncs: "W syncs (T=512)",
    caption:
      "Compare SwiGLU + RMSNorm against bare SwiGLU and TTT-MLP (SiLU) at matched ~4.2k params. Adding inner RMSNorm turns SwiGLU at b=16 (MSE 0.6557, 10.73× faster) sharper than serial b=1 SiLU (0.7198).",
  },
  zh: {
    figTitle: "图 6 · 并行归约树 vs. Mini-batch 分块权衡 (实验 3)",
    modes: {
      minibatch: "Mini-batch 分块阶梯",
      linear: "线性并行树 O(log T)",
    },
    arches: {
      swiglu_rms: "SwiGLU + RMSNorm",
      silu: "TTT-MLP (SiLU)",
      swiglu_bare: "SwiGLU (裸版)",
    },
    dagLinearTitle: "线性循环 / DeltaNet · 转移满足结合律 → GPU 可在 O(log T) 步内树状归约",
    dagMiniTitle: (b, steps, archLabel) =>
      `${archLabel} (b=${b}) · 块内并行算梯度，跨 T=512 仅串行同步 ${steps} 次权重`,
    staleLabel: "块内冻结权重 W（梯度陈旧窗口）",
    syncLabel: "更新 W",
    chartTitle: "实测墙钟加速比 vs. 在线查询误差 MSE (T=512, ~4200 参对照)",
    xLabel: "分块大小 b（每多少个 token 更新一次 Wₜ）",
    sliderWord: "分块 b =",
    sliderAria: "Mini-batch 分块大小 b",
    readoutChunk: "分块 b",
    readoutSpeedup: "加速比",
    readoutMse: "在线 MSE",
    readoutSyncs: "串行同步次数",
    caption:
      "在 ~4200 同参数下对照三组实现：裸 SwiGLU 在线追不上 SiLU，而补上零参数 Inner RMSNorm 后，SwiGLU 在 b=16 并行分块（MSE 0.6557，提速 10.73×）甚至比逐 token 串行的 b=1 SiLU（0.7198）更准。",
  },
};

const W = 600;
const H_DAG = 128;
const H_CHART = 198;

export function Exp3MinibatchWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];

  const [chunkIdx, setChunkIdx] = useState<number>(4); // default b = 16
  const [dagMode, setDagMode] = useState<DagMode>("minibatch");
  const [modelArch, setModelArch] = useState<ModelArch>("swiglu_rms");

  const table = EXP3_TABLES[modelArch];
  const rows = table.rows;
  const row = rows[chunkIdx];
  const syncSteps = 512 / row.b;
  const accent = table.accent;

  const PAD = { left: 42, right: 44, top: 22, bottom: 34 };
  const PW = W - PAD.left - PAD.right;
  const PH = H_CHART - PAD.top - PAD.bottom;
  const colW = PW / rows.length;
  const colCenter = (idx: number) => PAD.left + (idx + 0.5) * colW;
  const ySpeed = (sp: number) => PAD.top + (1 - Math.min(40, sp) / 40) * PH;
  const yMse = (m: number) => PAD.top + (1 - (Math.min(1.22, Math.max(0.38, m)) - 0.38) / 0.84) * PH;

  const handleChartPointer = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    const rawIdx = Math.floor((sx - PAD.left) / colW);
    setChunkIdx(Math.max(0, Math.min(rows.length - 1, rawIdx)));
  };

  const visTokens = 16;
  const visChunk = Math.min(visTokens, row.b);
  const nChunks = Math.ceil(visTokens / visChunk);
  const dagLeft = 24;
  const dagW = W - 48;
  const tokW = dagW / visTokens;

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label="Execution model">
          {(["minibatch", "linear"] as DagMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={dagMode === m ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={dagMode === m}
              onClick={() => setDagMode(m)}
            >
              {t.modes[m]}
            </button>
          ))}
        </div>
      </div>

      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H_DAG}`} style={{ display: "block", width: "100%", height: "auto" }}>
          <text
            x="16"
            y="17"
            fill="#737373"
            fontSize="10"
            fontFamily='"IBM Plex Mono", ui-monospace, monospace'
          >
            {dagMode === "linear"
              ? t.dagLinearTitle
              : t.dagMiniTitle(row.b, syncSteps, t.arches[modelArch])}
          </text>

          {dagMode === "linear" ? (
            <g>
              {[0, 1, 2, 3, 4].map((lvl) => {
                const count = 16 >> lvl;
                const y = 104 - lvl * 18;
                const span = dagW / count;
                return Array.from({ length: count }, (_, i) => {
                  const x = dagLeft + (i + 0.5) * span;
                  const parentX = dagLeft + (Math.floor(i / 2) + 0.5) * (span * 2);
                  const parentY = y - 18;
                  return (
                    <g key={`${lvl}-${i}`}>
                      {lvl < 4 && (
                        <line
                          x1={x}
                          y1={y - 4}
                          x2={parentX}
                          y2={parentY + 4}
                          stroke="#b8d5dd"
                          strokeWidth="1.2"
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={lvl === 4 ? 4.5 : 3.2}
                        fill={lvl === 4 ? "#0c718c" : "#eef4f6"}
                        stroke="#0c718c"
                        strokeWidth="1.25"
                      />
                    </g>
                  );
                });
              })}
              <text
                x={W - 24}
                y="34"
                textAnchor="end"
                fill="#0c718c"
                fontSize="10"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                depth = log₂(T)
              </text>
            </g>
          ) : (
            <g>
              {Array.from({ length: nChunks }, (_, ci) => {
                const x0 = dagLeft + ci * visChunk * tokW + 2;
                const wBox = visChunk * tokW - 4;
                const showStale = visChunk > 1;
                return (
                  <g key={ci}>
                    <rect
                      x={x0}
                      y="38"
                      width={wBox}
                      height="52"
                      rx="3"
                      fill={
                        modelArch === "silu"
                          ? "rgba(12, 113, 140, 0.06)"
                          : "rgba(110, 60, 201, 0.06)"
                      }
                      stroke={accent}
                      strokeWidth="1.15"
                    />
                    {showStale && (
                      <line
                        x1={x0 + 3}
                        y1="43"
                        x2={x0 + wBox - 3}
                        y2="43"
                        stroke="#c9362b"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    )}
                    {ci < nChunks - 1 && (
                      <g>
                        <line
                          x1={x0 + wBox + 0.5}
                          y1="64"
                          x2={x0 + wBox + 4.5}
                          y2="64"
                          stroke="#111111"
                          strokeWidth="1.5"
                        />
                        <circle cx={x0 + wBox + 2.5} cy="64" r="2.2" fill="#111111" />
                      </g>
                    )}
                  </g>
                );
              })}

              {Array.from({ length: visTokens }, (_, ti) => {
                const cxTok = dagLeft + (ti + 0.5) * tokW;
                return (
                  <g key={ti}>
                    <rect
                      x={cxTok - Math.min(8, tokW * 0.28)}
                      y="54"
                      width={Math.min(16, tokW * 0.56)}
                      height="24"
                      rx="2"
                      fill="#ffffff"
                      stroke="#b5cfd6"
                      strokeWidth="1"
                    />
                    <text
                      x={cxTok}
                      y="69"
                      textAnchor="middle"
                      fill="#737373"
                      fontSize="8.5"
                      fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                    >
                      x{ti + 1}
                    </text>
                  </g>
                );
              })}

              <g fontSize="9.5" fontFamily='"IBM Plex Mono", ui-monospace, monospace'>
                <line x1={dagLeft} y1="108" x2={dagLeft + 14} y2="108" stroke="#c9362b" strokeWidth="2" />
                <text x={dagLeft + 20} y="111" fill="#737373">
                  {t.staleLabel}
                </text>
                <circle cx={W - 86} cy="108" r="2.5" fill="#111111" />
                <text x={W - 78} y="111" fill="#111111">
                  {t.syncLabel}
                </text>
              </g>
            </g>
          )}
        </svg>

        <div style={{ borderTop: "1px solid var(--line)" }}>
          <svg
            viewBox={`0 0 ${W} ${H_CHART}`}
            style={{ display: "block", width: "100%", height: "auto", cursor: "pointer" }}
            onPointerMove={(e) => handleChartPointer(e.clientX, e.currentTarget)}
            onClick={(e) => handleChartPointer(e.clientX, e.currentTarget)}
          >
            <text
              x={PAD.left + 6}
              y="15"
              fill="#737373"
              fontSize="10"
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
            >
              {t.chartTitle}
            </text>

            {[0, 10, 20, 30, 40].map((sp) => {
              const y = ySpeed(sp);
              return (
                <g key={sp}>
                  <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#f0f0f0" strokeWidth="1" />
                  <text
                    x={PAD.left - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    fill={accent}
                    fontSize="9.5"
                    fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                  >
                    {sp}×
                  </text>
                </g>
              );
            })}

            {[0.4, 0.7, 1.0].map((m) => (
              <text
                key={m}
                x={W - PAD.right + 6}
                y={yMse(m) + 3.5}
                textAnchor="start"
                fill="#c9362b"
                fontSize="9.5"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                {m.toFixed(1)}
              </text>
            ))}

            <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PH} stroke="#cfcfcf" />
            <line x1={W - PAD.right} y1={PAD.top} x2={W - PAD.right} y2={PAD.top + PH} stroke="#cfcfcf" />
            <line x1={PAD.left} y1={PAD.top + PH} x2={W - PAD.right} y2={PAD.top + PH} stroke="#cfcfcf" />

            {rows.map((d, idx) => {
              const xMid = colCenter(idx);
              const bw = Math.min(34, colW * 0.56);
              const yTop = ySpeed(d.speedup);
              const hBar = PAD.top + PH - yTop;
              const isSel = idx === chunkIdx;
              const fillIdle =
                modelArch === "silu" ? "rgba(12, 113, 140, 0.08)" : "rgba(110, 60, 201, 0.08)";
              const fillSel =
                modelArch === "silu" ? "rgba(12, 113, 140, 0.22)" : "rgba(110, 60, 201, 0.22)";
              return (
                <g key={d.b}>
                  <rect
                    x={xMid - bw * 0.5}
                    y={yTop}
                    width={bw}
                    height={hBar}
                    fill={isSel ? fillSel : fillIdle}
                    stroke={accent}
                    strokeWidth={isSel ? "1.6" : "1"}
                  />
                  <text
                    x={xMid}
                    y={PAD.top + PH + 14}
                    textAnchor="middle"
                    fill={isSel ? "#111111" : "#737373"}
                    fontWeight={isSel ? 600 : 400}
                    fontSize="10.5"
                    fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                  >
                    {d.b}
                  </text>
                </g>
              );
            })}

            <path
              d={rows.map((d, idx) => `${idx === 0 ? "M" : "L"}${colCenter(idx).toFixed(1)},${yMse(d.mse).toFixed(1)}`).join(" ")}
              fill="none"
              stroke="#c9362b"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {rows.map((d, idx) => (
              <circle
                key={d.b}
                cx={colCenter(idx)}
                cy={yMse(d.mse)}
                r={idx === chunkIdx ? 4.4 : 2.8}
                fill="#ffffff"
                stroke="#c9362b"
                strokeWidth={idx === chunkIdx ? 2.2 : 1.5}
              />
            ))}

            <text
              x={PAD.left + PW * 0.5}
              y={H_CHART - 4}
              textAnchor="middle"
              fill="#737373"
              fontSize="10"
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
            >
              {t.xLabel}
            </text>
          </svg>
        </div>

        <div className="ttt-fig__readout">
          <span className="ink">
            {t.readoutChunk} = {row.b} ({table.params})
          </span>
          <span style={{ color: accent }}>
            {t.readoutSpeedup}: {row.speedup.toFixed(2)}× ({row.ms.toFixed(2)} ms)
          </span>
          <span style={{ color: "#c9362b" }}>
            {t.readoutMse}: {row.mse.toFixed(4)}
          </span>
          <span className="muted">
            {t.readoutSyncs}: {syncSteps}
          </span>
        </div>
      </div>

      <div className="ttt-fig__bar">
        <div className="ttt-fig__group" role="group" aria-label="Memory block">
          {(["swiglu_rms", "silu", "swiglu_bare"] as ModelArch[]).map((a) => (
            <button
              key={a}
              type="button"
              className={modelArch === a ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={modelArch === a}
              onClick={() => setModelArch(a)}
            >
              {t.arches[a]}
            </button>
          ))}
        </div>
        <div className="ttt-fig__group" style={{ flex: "1 1 200px", alignItems: "center" }}>
          <span className="muted">{t.sliderWord}</span>
          <input
            type="range"
            min={0}
            max={rows.length - 1}
            step={1}
            value={chunkIdx}
            aria-label={t.sliderAria}
            className="ttt-fig__range"
            onChange={(e) => setChunkIdx(Number(e.target.value))}
          />
          <span className="ink">{row.b}</span>
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
