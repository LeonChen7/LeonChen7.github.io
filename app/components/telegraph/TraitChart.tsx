import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { DATA, METHOD_COLOR, MONO, MUTED, type Trait } from "./common";
import { Toggle } from "./DeskWidget";

type Shown = Exclude<Trait, "over" | "reward" | "stops">;
const TRAITS: Shown[] = ["stop", "caps", "digit", "sep", "len", "use"];
const ALGOS = ["grpo", "dpo", "ppo"] as const;

const COPY: Record<
  BlogLang,
  { figTitle: string; traits: Record<Shown, string>; base: string; sft: string; plain: string; step: string; caption: string }
> = {
  en: {
    figTitle: "fig 3 · how the dialect forms, stage by stage",
    traits: {
      stop: "stopwords",
      caps: "ALL-CAPS words",
      digit: "words with digits",
      sep: "commas & semicolons per word",
      len: "letters per word",
      use: "words ÷ budget",
    },
    base: "base",
    sft: "SFT",
    plain: "the passage itself",
    step: "RL step",
    caption:
      "Every held-out telegram at each eval (100 passages × 3 budgets × 3 seeds). Dashed: the passage's own first N words.",
  },
  zh: {
    figTitle: "图 3 · 电报体是怎么一步步形成的",
    traits: {
      stop: "停用词",
      caps: "全大写词",
      digit: "含数字的词",
      sep: "每词逗号/分号数",
      len: "每词字母数",
      use: "词数 ÷ 预算",
    },
    base: "基座",
    sft: "SFT",
    plain: "原文本身",
    step: "RL 步数",
    caption:
      "每次评测的全部测试电报（100 段 × 3 个预算 × 3 个种子）。虚线：原文前 N 个词。",
  },
};

const W = 600;
const H = 230;
const PAD = { left: 46, right: 58, top: 16, bottom: 38 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;
const X0 = PAD.left + 10; // base
const X1 = PAD.left + 70; // SFT (= RL step 0)
const xStep = (s: number) => X1 + (s / 250) * (W - PAD.right - 10 - X1);

export function TraitChart() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [trait, setTrait] = useState<Shown>("stop");
  const T = DATA.trends;
  const vals = [T.refs.base[trait], T.refs.truncate[trait], ...ALGOS.flatMap((a) => T[a].map((p) => p[trait]))];
  const lo = Math.min(0, ...vals);
  const hi = Math.max(...vals) * 1.12;
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * PH;
  const pct = trait !== "len" && trait !== "sep";
  const fmt = (v: number) => (pct ? `${Math.round(v * 100)}%` : v.toFixed(2));
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
      </div>
      <div style={{ marginBottom: 8, fontFamily: MONO, fontSize: 12 }}>
        <Toggle items={TRAITS.map((k) => ({ id: k, text: t.traits[k] }))} value={trait} onChange={setTrait} />
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#ececec" />
              <text x={PAD.left - 8} y={y(v) + 3.5} textAnchor="end" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
                {fmt(v)}
              </text>
            </g>
          ))}
          <line x1={PAD.left} x2={W - PAD.right} y1={y(T.refs.truncate[trait])} y2={y(T.refs.truncate[trait])} stroke="#111" strokeDasharray="4 3" />
          <text x={W - PAD.right + 4} y={y(T.refs.truncate[trait]) + 3.5} fill="#111" fontSize={9.5} fontFamily={MONO}>
            {lang === "en" ? "plain" : "原文"}
          </text>
          <text x={X0} y={PAD.top + PH + 15} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.base}
          </text>
          <text x={X1} y={PAD.top + PH + 15} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.sft}
          </text>
          {[50, 100, 150, 200, 250].map((s) => (
            <text key={s} x={xStep(s)} y={PAD.top + PH + 15} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
              {s}
            </text>
          ))}
          <text x={(X1 + W - PAD.right) / 2} y={H - 4} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.step} →
          </text>
          {ALGOS.map((a) => {
            const pts: [number, number][] = [[X0, T.refs.base[trait]], ...T[a].map((p) => [xStep(p.step), p[trait]] as [number, number])];
            const d = pts.map(([x, v], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y(v).toFixed(1)}`).join(" ");
            const last = pts[pts.length - 1];
            return (
              <g key={a}>
                <path d={d} fill="none" stroke={METHOD_COLOR[a]} strokeWidth={1.8} />
                {pts.map(([x, v], i) => (
                  <circle key={i} cx={x} cy={y(v)} r={2.6} fill={METHOD_COLOR[a]} />
                ))}
                <text x={last[0] + 6} y={y(last[1]) + 3.5} fill={METHOD_COLOR[a]} fontSize={10.5} fontFamily={MONO}>
                  {a.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__readout">
          <span>
            {t.base}: <b>{fmt(T.refs.base[trait])}</b>
          </span>
          <span>
            {t.sft}: <b>{fmt(T.grpo[0][trait])}</b>
          </span>
          {ALGOS.map((a) => (
            <span key={a} className="ttt-fig__legend-item">
              <span className="ttt-fig__swatch" style={{ background: METHOD_COLOR[a] }} />
              {a.toUpperCase()}: {fmt(T[a][T[a].length - 1][trait])}
            </span>
          ))}
          <span className="muted">
            {t.plain}: {fmt(T.refs.truncate[trait])}
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
