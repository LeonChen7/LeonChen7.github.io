import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type PhaseId = "read" | "query";
type ContextId = "4k" | "16k" | "64k" | "128k";

const CONTEXTS: Record<ContextId, { label: string; tokens: number; segments: number }> = {
  "4k": { label: "4K", tokens: 4096, segments: 8 },
  "16k": { label: "16K", tokens: 16384, segments: 32 },
  "64k": { label: "64K", tokens: 65536, segments: 128 },
  "128k": { label: "128K", tokens: 131072, segments: 256 },
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    phaseLabel: string;
    readBtn: string;
    queryBtn: string;
    ctxLabel: string;
    frozenLayer: string;
    backboneNote: string;
    segmentStream: string;
    localRope: string;
    localGrad: string;
    swigluCard: string;
    kvDiscarded: string;
    queryToken: string;
    queryProj: string;
    readoutNote: string;
    concatAttn: string;
    scaleHeader: string;
    fullKvLabel: string;
    fullKvSub: string;
    moneKvLabel: string;
    moneKvSub: string;
    footPhase: string;
    footPaper: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 1 · two-phase decoupled inference (MoNe)",
    phaseLabel: "phase",
    readBtn: "1 · test-time reading",
    queryBtn: "2 · O(1) query",
    ctxLabel: "context N",
    frozenLayer: "frozen Transformer layer",
    backboneNote: "pretrained weights locked",
    segmentStream: "segment sᵢ (T = 512)",
    localRope: "local RoPE p = j mod 512",
    localGrad: "layer-local grad  −∇W vᵀM(k)",
    swigluCard: "SwiGLU card  W^(l)",
    kvDiscarded: "raw segment KV discarded",
    queryToken: "query x_q",
    queryProj: "W_q x_q → h",
    readoutNote: "M(·; W_S) + RMSNorm",
    concatAttn: "Attention(Q, [K ∥ W_k h], [V ∥ W_v h])",
    scaleHeader: "active KV buffer vs. context length",
    fullKvLabel: "Full-KV ICL",
    fullKvSub: "grows O(N)",
    moneKvLabel: "MoNe active buffer",
    moneKvSub: "capped O(1)",
    footPhase: "segments (T=512):",
    footPaper: "Cho et al. (2026) at 128K: ~80% compute & peak GPU memory cut · +6.4% params · 32× RoPE extrapolation",
    caption:
      "Toggle between Phase 1 and Phase 2, then scale context N from 4K to 128K. Because each chunk resets RoPE locally and drops raw KV after updating W^(l), active memory stays flat at T = 512 plus the tiny SwiGLU card.",
  },
  zh: {
    figTitle: "图 1 · 两阶段解耦推理 (MoNe)",
    phaseLabel: "阶段",
    readBtn: "1 · 分段测试时阅读",
    queryBtn: "2 · O(1) 虚拟 KV 查询",
    ctxLabel: "上下文 N",
    frozenLayer: "冻结 Transformer 主干层",
    backboneNote: "预训练主干权重锁定",
    segmentStream: "分段 sᵢ (T = 512)",
    localRope: "段内局部 RoPE: j mod 512",
    localGrad: "层内局部梯度  −∇W vᵀM(k)",
    swigluCard: "SwiGLU 记忆卡  W^(l)",
    kvDiscarded: "本段原始 KV 用完即丢",
    queryToken: "提问 x_q",
    queryProj: "W_q x_q → h",
    readoutNote: "M(·; W_S) + RMSNorm",
    concatAttn: "Attention(Q, [K ∥ W_k h], [V ∥ W_v h])",
    scaleHeader: "活跃 KV 缓存体积 vs. 上下文长度",
    fullKvLabel: "全量 KV 推理",
    fullKvSub: "O(N) 线性膨胀",
    moneKvLabel: "MoNe 活跃缓存",
    moneKvSub: "恒定 O(1)",
    footPhase: "分段数 (T=512)：",
    footPaper: "Cho et al. (2026) 128K 实测：算力与峰值显存各省约 ~80% · 外挂参数 +6.4% · 32× 窗口外推",
    caption:
      "切换「阶段 1 / 阶段 2」，并把上下文 N 从 4K 拉到 128K：每读完 512 token 一段就通过层内局部梯度压进 SwiGLU 记忆卡并丢弃原始 KV，活跃缓存与单次查询开销完全脱钩。",
  },
};

export function MoNeTwoPhaseWidget() {
  const { lang } = useBlogLang();
  const c = COPY[lang];
  const [phase, setPhase] = useState<PhaseId>("read");
  const [ctxId, setCtxId] = useState<ContextId>("128k");

  const ctx = CONTEXTS[ctxId];
  const fullRatio = (ctx.tokens / CONTEXTS["128k"].tokens) * 100;
  // Active buffer: 512 token segment vs 131072 max, floor width so it remains clearly legible
  const moneRatio = Math.max(3.5, (512 / CONTEXTS["128k"].tokens) * 100);

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{c.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span>
            {c.footPhase} <strong className="ink">{ctx.segments}</strong>
          </span>
        </span>
      </div>

      <div className="ttt-fig__stage">
        <svg
          viewBox="0 0 560 218"
          style={{ display: "block", width: "100%", height: "auto" }}
          role="img"
          aria-label={c.figTitle}
        >
          <defs>
            <marker
              id="mone-arrow-teal"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#0c718c" />
            </marker>
            <marker
              id="mone-arrow-ink"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#555555" />
            </marker>
          </defs>

          {/* Left: Input segments or Query */}
          {phase === "read" ? (
            <g>
              {/* Segment stack */}
              {[0, 1, 2].map((idx) => (
                <rect
                  key={idx}
                  x={20 + idx * 4}
                  y={34 + idx * 4}
                  width="130"
                  height="48"
                  rx="3"
                  fill={idx === 2 ? "#ffffff" : "#f7f7f7"}
                  stroke={idx === 2 ? "#0c718c" : "#d0d0d0"}
                  strokeWidth={idx === 2 ? "1.3" : "1"}
                />
              ))}
              <text x="93" y="59" textAnchor="middle" fill="#111111" fontSize="11" fontWeight="600">
                {c.segmentStream}
              </text>
              <text x="93" y="75" textAnchor="middle" fill="#0c718c" fontSize="9.5">
                {c.localRope}
              </text>

              {/* Discarded KV badge below */}
              <rect
                x="28"
                y="124"
                width="130"
                height="40"
                rx="3"
                fill="#fafafa"
                stroke="#d5d5d5"
                strokeDasharray="3 2.5"
              />
              <line x1="36" y1="158" x2="150" y2="130" stroke="#b44c2e" strokeWidth="1.2" opacity="0.65" />
              <text x="93" y="148" textAnchor="middle" fill="#666666" fontSize="9.5">
                {c.kvDiscarded}
              </text>

              {/* Arrow into SwiGLU card */}
              <path
                d="M 162 66 L 200 66 L 200 132 L 222 132"
                fill="none"
                stroke="#0c718c"
                strokeWidth="1.6"
                markerEnd="url(#mone-arrow-teal)"
              />
              <text x="195" y="150" textAnchor="middle" fill="#0c718c" fontSize="9.5">
                s₁..s_{ctx.segments}
              </text>
            </g>
          ) : (
            <g>
              {/* Query box */}
              <rect x="24" y="52" width="128" height="44" rx="3" fill="#ffffff" stroke="#111111" strokeWidth="1.2" />
              <text x="88" y="72" textAnchor="middle" fill="#111111" fontSize="11" fontWeight="600">
                {c.queryToken}
              </text>
              <text x="88" y="87" textAnchor="middle" fill="#666666" fontSize="9.5">
                W_q, W_k, W_v (+LoRA)
              </text>

              {/* Arrow up to Backbone Attention */}
              <line
                x1="154"
                y1="62"
                x2="220"
                y2="62"
                stroke="#555555"
                strokeWidth="1.3"
                markerEnd="url(#mone-arrow-ink)"
              />
              {/* Arrow down to frozen SwiGLU card */}
              <path
                d="M 154 84 L 188 84 L 188 148 L 220 148"
                fill="none"
                stroke="#0c718c"
                strokeWidth="1.6"
                markerEnd="url(#mone-arrow-teal)"
              />
              <text x="184" y="164" textAnchor="middle" fill="#0c718c" fontSize="9.5">
                {c.queryProj}
              </text>
            </g>
          )}

          {/* Frozen Transformer Layer Block */}
          <rect
            x="226"
            y="24"
            width="312"
            height="66"
            rx="4"
            fill="#f7f7f7"
            stroke="#c8c8c8"
            strokeWidth="1.2"
          />
          <text x="240" y="43" fill="#111111" fontSize="11" fontWeight="600">
            {c.frozenLayer}
          </text>
          <text x="524" y="43" textAnchor="end" fill="#777777" fontSize="9.5">
            {c.backboneNote}
          </text>

          {phase === "read" ? (
            <text x="382" y="68" textAnchor="middle" fill="#666666" fontSize="10">
              x^(l) → W_k, W_v (+LoRA) → (k_j, v_j) · no cross-layer backprop
            </text>
          ) : (
            <text x="382" y="68" textAnchor="middle" fill="#111111" fontSize="10.5" fontWeight="600">
              {c.concatAttn}
            </text>
          )}

          {/* SwiGLU Fast-Weight Card */}
          <rect
            x="226"
            y="112"
            width="312"
            height="78"
            rx="4"
            fill={phase === "read" ? "rgba(12, 113, 140, 0.07)" : "#ffffff"}
            stroke="#0c718c"
            strokeWidth="1.5"
          />
          <text x="240" y="132" fill="#0c718c" fontSize="11" fontWeight="600">
            {c.swigluCard} · +6.4%
          </text>
          <text x="524" y="132" textAnchor="end" fill="#0c718c" fontSize="9.5">
            {phase === "read" ? "updating on sphere" : "W_S frozen · O(1)"}
          </text>
          <text x="240" y="154" fill="#222222" fontSize="10.2">
            M(x; W) = W_outᵀ (SiLU(W_gate x) ⊙ W_in x)
          </text>
          <text x="240" y="174" fill="#555555" fontSize="9.8">
            {phase === "read" ? c.localGrad : c.readoutNote}
          </text>

          {/* Link between Card and Backbone Layer */}
          {phase === "read" ? (
            <line
              x1="382"
              y1="92"
              x2="382"
              y2="110"
              stroke="#0c718c"
              strokeWidth="1.4"
              markerEnd="url(#mone-arrow-teal)"
            />
          ) : (
            <g>
              <line
                x1="468"
                y1="112"
                x2="468"
                y2="92"
                stroke="#0c718c"
                strokeWidth="1.6"
                markerEnd="url(#mone-arrow-teal)"
              />
              <text x="478" y="104" fill="#0c718c" fontSize="9.5" fontWeight="600">
                [W_k h, W_v h]
              </text>
            </g>
          )}
        </svg>

        {/* Active KV scaling comparison bars inside bordered stage */}
        <div className="ttt-sim" style={{ borderTop: "1px solid var(--line)" }}>
          <div className="ttt-sim__rows">
            <div className="ttt-sim__row">
              <div className="ttt-sim__label">
                <span>{c.fullKvLabel}</span>
                <span className="muted">{c.fullKvSub}</span>
              </div>
              <div className="ttt-sim__track">
                <div
                  className="ttt-sim__fill"
                  style={{ width: `${fullRatio}%`, background: "#b44c2e" }}
                />
              </div>
              <div className="ttt-sim__val">
                <span>{ctx.tokens.toLocaleString()} tok</span>
                <span className="muted">({ctx.label})</span>
              </div>
            </div>

            <div className="ttt-sim__row">
              <div className="ttt-sim__label">
                <span>{c.moneKvLabel}</span>
                <span className="muted">{c.moneKvSub}</span>
              </div>
              <div className="ttt-sim__track">
                <div
                  className="ttt-sim__fill"
                  style={{ width: `${moneRatio}%`, background: "#0c718c" }}
                />
              </div>
              <div className="ttt-sim__val">
                <span style={{ color: "#0c718c", fontWeight: 600 }}>512 tok</span>
                <span className="muted">(S={ctx.segments})</span>
              </div>
            </div>
          </div>
        </div>

        <div className="ttt-fig__readout">
          <span className="muted">{c.footPaper}</span>
        </div>
      </div>

      <div className="ttt-fig__bar">
        <div className="ttt-fig__group">
          <button
            type="button"
            className={phase === "read" ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
            onClick={() => setPhase("read")}
          >
            {c.readBtn}
          </button>
          <button
            type="button"
            className={phase === "query" ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
            onClick={() => setPhase("query")}
          >
            {c.queryBtn}
          </button>
        </div>
        <div className="ttt-fig__group">
          {(Object.keys(CONTEXTS) as ContextId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={ctxId === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              onClick={() => setCtxId(id)}
            >
              {CONTEXTS[id].label}
            </button>
          ))}
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{c.caption}</figcaption>
    </figure>
  );
}
