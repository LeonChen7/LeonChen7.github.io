import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type ChannelId = "text" | "weights" | "hybrid" | "steer";

const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const INK = "#111111";
const MUTED = "#737373";
const FAINT = "#d9d9d9";
const ACCENT = "#c9362b";

/** Which boxes and wires light up for each way of storing experience. */
const LIT: Record<ChannelId, { context: boolean; weights: boolean; steer: boolean }> = {
  text: { context: true, weights: false, steer: false },
  weights: { context: false, weights: true, steer: false },
  hybrid: { context: true, weights: true, steer: false },
  steer: { context: false, weights: false, steer: true },
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    aria: string;
    names: Record<ChannelId, string>;
    boxes: { stream: string; context: string; backbone: string; weights: string; steer: string; next: string };
    rows: { where: string; when: string; risk: string };
    detail: Record<ChannelId, { where: string; when: string; risk: string }>;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 1 · where experience lives",
    aria: "Memory paradigm",
    names: { text: "text in context", weights: "adapted weights", hybrid: "hybrid", steer: "bounded steerer" },
    boxes: {
      stream: "past tasks",
      context: "retrieved notes",
      backbone: "backbone",
      weights: "Δ weights",
      steer: "steerer",
      next: "next token",
    },
    rows: { where: "stored in", when: "touches inference", risk: "typical failure" },
    detail: {
      text: {
        where: "notes / trajectories in a store",
        when: "every token, through the prompt",
        risk: "context noise; weak against habits",
      },
      weights: {
        where: "the backbone (or a LoRA on it)",
        when: "every token, unbounded",
        risk: "drift on unrelated inputs",
      },
      hybrid: {
        where: "both",
        when: "both at once",
        risk: "gains and harms can't be attributed",
      },
      steer: {
        where: "a small side model",
        when: "a capped tilt on the logits",
        risk: "can only pick what the backbone proposes",
      },
    },
    caption:
      "A schematic, not a benchmark. The question that separates the four is not where memory is stored but how it is allowed to touch the forward pass at inference time.",
  },
  zh: {
    figTitle: "图 1 · 经验存在哪里",
    aria: "记忆范式",
    names: { text: "上下文文本", weights: "改权重", hybrid: "混合", steer: "有界转向器" },
    boxes: {
      stream: "过去的任务",
      context: "检索到的笔记",
      backbone: "骨干模型",
      weights: "Δ 权重",
      steer: "转向器",
      next: "下一个 token",
    },
    rows: { where: "存在", when: "推理时怎么介入", risk: "典型问题" },
    detail: {
      text: {
        where: "外部库里的笔记 / 轨迹",
        when: "经由 prompt 影响每个 token",
        risk: "上下文噪声；推不动习惯",
      },
      weights: {
        where: "骨干本身（或其上的 LoRA）",
        when: "影响每个 token，没有上限",
        risk: "无关输入上的漂移",
      },
      hybrid: {
        where: "两边都有",
        when: "两边同时介入",
        risk: "收益和伤害无法归因",
      },
      steer: {
        where: "一个外挂的小模型",
        when: "对 logits 做有上限的倾斜",
        risk: "只能在骨干给出的候选里挑",
      },
    },
    caption: "示意图，不是实验结果。区分这四种做法的关键不在于记忆存在哪，而在于推理时允许它以什么方式碰到前向计算。",
  },
};

function Box({
  x,
  y,
  w,
  h,
  label,
  on,
  dashed,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  on: boolean;
  dashed?: boolean;
}) {
  return (
    <g opacity={on ? 1 : 0.35} style={{ transition: "opacity 0.25s" }}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={4}
        fill="#ffffff"
        stroke={on ? INK : FAINT}
        strokeWidth={1.2}
        strokeDasharray={dashed ? "4 3" : undefined}
      />
      <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fill={on ? INK : MUTED} fontSize={11} fontFamily={MONO}>
        {label}
      </text>
    </g>
  );
}

function Wire({ d, on, accent }: { d: string; on: boolean; accent?: boolean }) {
  return (
    <path
      d={d}
      fill="none"
      stroke={on ? (accent ? ACCENT : INK) : FAINT}
      strokeWidth={on ? 1.6 : 1}
      markerEnd={on ? (accent ? "url(#mc-arrow-accent)" : "url(#mc-arrow)") : "url(#mc-arrow-faint)"}
      style={{ transition: "stroke 0.25s" }}
    />
  );
}

export function MemoryChannelsFigure() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [mode, setMode] = useState<ChannelId>("text");
  const lit = LIT[mode];
  const d = t.detail[mode];

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label={t.aria}>
          {(Object.keys(LIT) as ChannelId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={mode === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
            >
              {t.names[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox="0 0 600 220" style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          <defs>
            {[
              ["mc-arrow", INK],
              ["mc-arrow-accent", ACCENT],
              ["mc-arrow-faint", FAINT],
            ].map(([id, c]) => (
              <marker key={id} id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill={c} />
              </marker>
            ))}
          </defs>

          <Box x={20} y={92} w={104} h={36} label={t.boxes.stream} on />
          <Box x={184} y={22} w={124} h={34} label={t.boxes.context} on={lit.context} dashed />
          <Box x={224} y={92} w={144} h={36} label={t.boxes.backbone} on />
          <Box x={224} y={164} w={144} h={34} label={t.boxes.weights} on={lit.weights} dashed />
          <Box x={410} y={22} w={88} h={34} label={t.boxes.steer} on={lit.steer} dashed />
          <Box x={500} y={92} w={84} h={36} label={t.boxes.next} on />

          {/* write paths: experience -> store */}
          <Wire d="M124,100 C150,90 160,50 184,40" on={lit.context} />
          <Wire d="M124,120 C150,140 180,180 224,181" on={lit.weights} />
          <Wire d="M110,92 C130,4 400,2 440,22" on={lit.steer} />
          {/* read paths at inference */}
          <Wire d="M270,56 L280,92" on={lit.context} accent />
          <Wire d="M296,164 L296,128" on={lit.weights} accent />
          <Wire d="M454,56 C454,78 480,96 500,104" on={lit.steer} accent />
          <Wire d="M368,110 L500,110" on />

          <text x={20} y={212} fill={MUTED} fontSize={10} fontFamily={MONO}>
            ── {lang === "en" ? "write" : "写入"}
          </text>
          <text x={92} y={212} fill={ACCENT} fontSize={10} fontFamily={MONO}>
            ── {lang === "en" ? "read at inference" : "推理时读取"}
          </text>
        </svg>
        <div className="ttt-fig__readout">
          <span>
            {t.rows.where}: <b>{d.where}</b>
          </span>
          <span>
            {t.rows.when}: <b>{d.when}</b>
          </span>
          <span>
            {t.rows.risk}: <b>{d.risk}</b>
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
