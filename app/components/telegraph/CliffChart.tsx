import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, DATA, GOOD, METHOD_LABEL, MONO, MUTED, type Method } from "./common";
import { Toggle } from "./DeskWidget";

const METHODS: Method[] = ["bestof8", "sft", "ppo", "grpo", "dpo"];

const COPY: Record<
  BlogLang,
  { figTitle: string; xLabel: string; edge: string; paid: string; zero: string; over: string; median: string; ghost: string; caption: string }
> = {
  en: {
    figTitle: "fig 1 · where each method stands relative to the edge",
    xLabel: "words written − budget",
    edge: "the edge",
    paid: "paid by F1",
    zero: "reward 0",
    over: "over the edge",
    median: "median distance",
    ghost: "outline: SFT, where RL starts",
    caption:
      "100 held-out passages × 3 budgets (× 3 seeds for RL). Cut-off telegrams count as over.",
  },
  zh: {
    figTitle: "图 1 · 每种方法站在离悬崖多远的地方",
    xLabel: "写的词数 − 预算",
    edge: "悬崖边",
    paid: "按 F1 付钱",
    zero: "奖励为 0",
    over: "掉下去的比例",
    median: "距离中位数",
    ghost: "轮廓：SFT，也就是 RL 的起点",
    caption:
      "100 段测试原文 × 3 个预算（RL 再 × 3 个种子）。被截断的算超预算。",
  },
};

const W = 600;
const H = 230;
const PAD = { left: 44, right: 16, top: 22, bottom: 38 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;
const LO = -20;
const HI = 10;
const YMAX = 0.25;

export function CliffChart() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [m, setM] = useState<Method>("grpo");
  const c = DATA.cliff[m];
  const ghost = DATA.cliff.sft;
  const bw = PW / (HI - LO + 1);
  const x = (k: number) => PAD.left + (k - LO) * bw;
  const y = (v: number) => PAD.top + (1 - Math.min(v, YMAX) / YMAX) * PH;

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <Toggle items={METHODS.map((id) => ({ id, text: METHOD_LABEL[lang][id] }))} value={m} onChange={setM} />
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          <rect x={x(1)} y={PAD.top} width={x(HI + 1) - x(1)} height={PH} fill={BAD} fillOpacity={0.05} />
          {[0, 0.1, 0.2].map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#ececec" />
              <text x={PAD.left - 8} y={y(v) + 3.5} textAnchor="end" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          {Array.from({ length: HI - LO + 1 }, (_, i) => {
            const k = LO + i;
            const v = c.hist[String(k)] ?? 0;
            return (
              <g key={k}>
                <rect
                  x={x(k) + 1.5}
                  y={y(v)}
                  width={bw - 3}
                  height={PAD.top + PH - y(v)}
                  fill={k > 0 ? BAD : GOOD}
                  fillOpacity={0.8}
                />
                {v > YMAX && (
                  <text x={x(k) + bw / 2} y={y(v) + 11} textAnchor="middle" fill="#fff" fontSize={9} fontFamily={MONO}>
                    {Math.round(v * 100)}
                  </text>
                )}
              </g>
            );
          })}
          {m !== "sft" && (
            <path
              d={Array.from({ length: HI - LO + 1 }, (_, i) => {
                const k = LO + i;
                const v = ghost.hist[String(k)] ?? 0;
                return `${i === 0 ? "M" : "L"}${x(k)},${y(v)} L${x(k) + bw},${y(v)}`;
              }).join(" ")}
              fill="none"
              stroke="#111"
              strokeWidth={1}
              strokeDasharray="3 2"
            />
          )}
          <line x1={x(1)} x2={x(1)} y1={PAD.top - 10} y2={PAD.top + PH} stroke="#111" strokeWidth={1.5} />
          <text x={x(1) + 4} y={PAD.top - 2} fill="#111" fontSize={10.5} fontFamily={MONO}>
            {t.edge} → {t.zero}
          </text>
          <text x={x(1) - 4} y={PAD.top - 2} textAnchor="end" fill={GOOD} fontSize={10.5} fontFamily={MONO}>
            {t.paid}
          </text>
          {[-20, -15, -10, -5, 0, 5, 10].map((k) => (
            <text key={k} x={x(k) + bw / 2} y={PAD.top + PH + 15} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
              {k > 0 ? `+${k}` : k}
            </text>
          ))}
          <text x={PAD.left + PW / 2} y={H - 4} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.xLabel}
          </text>
        </svg>
        <div className="ttt-fig__readout">
          <span style={{ color: BAD }}>
            {t.over}: <b>{Math.round(c.over * 100)}%</b>
          </span>
          <span>
            {t.median}: <b>{c.median > 0 ? `+${c.median}` : c.median}</b>
          </span>
          {m !== "sft" && <span className="muted">{t.ghost}</span>}
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
