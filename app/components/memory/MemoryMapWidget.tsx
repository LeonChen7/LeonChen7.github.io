import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, MONO, MUTED } from "./landscape";

type Stage = "prompt" | "embed" | "weights" | "logits";
type When = "offline" | "between" | "within";

interface Method {
  id: string;
  name: string;
  /** Where the write lands; a router spans two stages. */
  stages: Stage[];
  when: When;
  bounded: boolean;
  en: string;
  zh: string;
}

// Placement follows each paper's own description of its mechanism.
const METHODS: Method[] = [
  {
    id: "rag",
    name: "RAG",
    stages: ["prompt"],
    when: "between",
    bounded: false,
    en: "Lewis et al. — past text is retrieved and placed in the prompt; the model is untouched.",
    zh: "Lewis 等——检索过去的文本放进 prompt，模型本身不动。",
  },
  {
    id: "tmem",
    name: "TMEM",
    stages: ["weights"],
    when: "within",
    bounded: false,
    en: "Ren et al. — when the context overflows, the agent distills it into QA pairs and writes them into fast LoRA weights online; the base is RL-trained to write useful supervision.",
    zh: "Ren 等——上下文写满时，智能体把它提炼成问答对，在线写进 LoRA 快权重；底模用强化学习训练，学会写出有用的监督。",
  },
  {
    id: "memt",
    name: "MemT-1.0",
    stages: ["weights"],
    when: "within",
    bounded: false,
    en: "MemTensor — a native memory block beside attention keeps a constant-size state, rewritten token by token with gated delta updates (erase, write, forget).",
    zh: "MemTensor——注意力旁边的原生记忆块维护一个大小固定的状态，按 token 用门控 delta 规则改写（擦除、写入、遗忘）。",
  },
  {
    id: "cove",
    name: "COVE",
    stages: ["prompt", "weights"],
    when: "between",
    bounded: false,
    en: "Ji et al. — a judge routes each task to editable memory, to parameter updates, or to both, and labels knowledge as volatile, stable or strategic before internalizing it.",
    zh: "Ji 等——一个评判者把每个任务分到可编辑记忆、参数更新或两者，并在内化前把知识标成易变、稳定或策略性。",
  },
  {
    id: "tima",
    name: "TIMA",
    stages: ["embed"],
    when: "within",
    bounded: false,
    en: "Sui et al. — the backbone is frozen; a small Internalizer turns recent interaction into a few latent tokens in the input, and is updated after each turn on its own low-entropy actions.",
    zh: "Sui 等——骨干冻结；一个小的 Internalizer 把最近的交互变成输入里的几个 latent token，每轮之后用自己低熵的动作更新。",
  },
  {
    id: "hs",
    name: "Harness-S",
    stages: ["weights"],
    when: "offline",
    bounded: false,
    en: "Zhang et al. — the policy is RL-trained under a base harness; when every attempt at a task fails, it retries under sibling harnesses evolved to target failure causes, and the verified rescues update its weights. Evaluation uses the base harness alone.",
    zh: "Zhang 等——策略在基础 harness 下做强化学习；一道题全部失败时，换几个针对失败原因演化出的兄弟 harness 重跑，经验证器判定后更新权重。评测时只用基础 harness。",
  },
  {
    id: "steer",
    name: "my try",
    stages: ["logits"],
    when: "between",
    bounded: true,
    en: "My try — the backbone is frozen; a small side model adds a tilt of at most r to the logits, updated after each task.",
    zh: "我的尝试——骨干冻结；一个外挂小模型给 logits 加上不超过 r 的倾斜，每做完一题更新一次。",
  },
];

const STAGES: Stage[] = ["prompt", "embed", "weights", "logits"];
const WHENS: When[] = ["offline", "between", "within"];

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    stage: Record<Stage, string>;
    when: Record<When, string>;
    bounded: string;
    unbounded: string;
    flow: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 1 · where a write lands, and when",
    stage: { prompt: "retrieval", embed: "input vectors", weights: "weights / state", logits: "output logits" },
    when: { offline: "offline", between: "between tasks", within: "within a task" },
    bounded: "bounded write",
    unbounded: "unbounded",
    flow: "a forward pass flows left to right →",
    caption:
      "Each dot is placed by the mechanism its paper describes: the column is where the write lands on the way from prompt to next token, the row is when it is written. Click a dot. The further left a write lands, the more of the computation it conditions; the further right, the less it can create.",
  },
  zh: {
    figTitle: "图 1 · 一次写入落在哪里、在什么时候",
    stage: { prompt: "检索", embed: "输入向量", weights: "权重 / 状态", logits: "输出 logits" },
    when: { offline: "离线", between: "任务之间", within: "任务之内" },
    bounded: "有界写入",
    unbounded: "无界",
    flow: "一次前向从左往右流动 →",
    caption:
      "每个点的位置都按论文自己描述的机制来放：列是写入落在从 prompt 到下一个 token 这条路上的哪一处，行是在什么时候写。点一下圆点看说明。写入落得越靠左，它影响的计算越多；越靠右，它能造出的新东西越少。",
  },
};

const W = 600;
const H = 250;
const COL0 = 120;
const COLW = (W - COL0 - 16) / 4;
const ROW0 = 46;
const ROWH = 56;

export function MemoryMapWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [pick, setPick] = useState("steer");
  const sel = METHODS.find((m) => m.id === pick)!;
  const label = (m: Method) => (lang === "zh" && m.id === "steer" ? "我的尝试" : m.name);

  // Dots that share a cell sit side by side.
  const cellOf = (m: Method) => `${STAGES.indexOf(m.stages[m.stages.length - 1])}-${WHENS.indexOf(m.when)}`;
  const pos = METHODS.map((m) => {
    const peers = METHODS.filter((o) => cellOf(o) === cellOf(m));
    const k = peers.indexOf(m);
    const ci = STAGES.indexOf(m.stages[m.stages.length - 1]);
    const ri = WHENS.indexOf(m.when);
    return {
      x: COL0 + COLW * (ci + 0.5) + (k - (peers.length - 1) / 2) * 56,
      y: ROW0 + ROWH * (ri + 0.5) + 6,
    };
  });

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span className="ttt-fig__legend-item">
            <svg width="12" height="12" aria-hidden="true">
              <rect x="1" y="1" width="10" height="10" fill={GOOD} />
            </svg>
            {t.bounded}
          </span>
          <span className="ttt-fig__legend-item">
            <svg width="12" height="12" aria-hidden="true">
              <circle cx="6" cy="6" r="5" fill={INK} />
            </svg>
            {t.unbounded}
          </span>
        </span>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {/* the pipeline */}
          {STAGES.map((st, i) => (
            <g key={st} fontFamily={MONO}>
              <rect x={COL0 + COLW * i + 6} y={14} width={COLW - 12} height={22} rx={3} fill="#f4f4f4" />
              <text x={COL0 + COLW * (i + 0.5)} y={29} textAnchor="middle" fill={INK} fontSize={10.5}>
                {t.stage[st]}
              </text>
              {i < STAGES.length - 1 && (
                <text x={COL0 + COLW * (i + 1)} y={29} textAnchor="middle" fill={MUTED} fontSize={10}>
                  →
                </text>
              )}
              <line x1={COL0 + COLW * (i + 0.5)} x2={COL0 + COLW * (i + 0.5)} y1={38} y2={H - 26} stroke="#f0f0f0" />
            </g>
          ))}
          {WHENS.map((w, i) => (
            <g key={w} fontFamily={MONO}>
              <line x1={COL0} x2={W - 16} y1={ROW0 + ROWH * i} y2={ROW0 + ROWH * i} stroke="#ececec" />
              <text x={COL0 - 10} y={ROW0 + ROWH * (i + 0.5) + 4} textAnchor="end" fill={MUTED} fontSize={10.5}>
                {t.when[w]}
              </text>
            </g>
          ))}
          <text x={W - 16} y={H - 8} textAnchor="end" fill={MUTED} fontSize={10} fontFamily={MONO}>
            {t.flow}
          </text>

          {/* COVE's router spans the prompt and the weights */}
          {METHODS.map((m, i) => {
            if (m.stages.length < 2) return null;
            const y = pos[i].y;
            const x0 = COL0 + COLW * (STAGES.indexOf(m.stages[0]) + 0.5);
            const x1 = pos[i].x;
            return <line key={`${m.id}-span`} x1={x0} x2={x1} y1={y} y2={y} stroke={pick === m.id ? INK : "#c8c8c8"} strokeWidth={2} strokeDasharray="4 3" />;
          })}

          {METHODS.map((m, i) => {
            const { x, y } = pos[i];
            const on = pick === m.id;
            const fill = m.bounded ? GOOD : INK;
            return (
              <g key={m.id} onClick={() => setPick(m.id)} style={{ cursor: "pointer" }}>
                {m.bounded ? (
                  <rect x={x - 6} y={y - 6} width={12} height={12} fill={fill} stroke={on ? BAD : "none"} strokeWidth={2} />
                ) : (
                  <circle cx={x} cy={y} r={6} fill={fill} stroke={on ? BAD : "none"} strokeWidth={2} />
                )}
                <circle cx={x} cy={y} r={16} fill="transparent" />
                <text x={x} y={y - 11} textAnchor="middle" fill={on ? INK : MUTED} fontSize={10.5} fontFamily={MONO} fontWeight={on ? 600 : 400}>
                  {label(m)}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__readout">
          <span>
            <b>{label(sel)}</b> · {lang === "en" ? sel.en : sel.zh}
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
