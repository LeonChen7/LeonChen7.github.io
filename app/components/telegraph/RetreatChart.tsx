import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, DATA, GOOD, METHOD_COLOR, MONO, MUTED } from "./common";
import { Toggle } from "./DeskWidget";

type Key = "over_budget" | "budget_use" | "reward";
const PROBES = ["p01907", "p00845", "p00706"];

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    keys: Record<Key, string>;
    step: string;
    probe: string;
    probeNames: string[];
    words: string;
    reward: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 2 · step back first, then fill the margin",
    keys: { over_budget: "over budget", budget_use: "words ÷ budget", reward: "training reward" },
    step: "step",
    probe: "GRPO seed 0, budget 12, at the latest eval ≤ this step",
    probeNames: ["climate", "Sunnyside", "Apollo"],
    words: "words",
    reward: "reward",
    caption:
      "Mean of 3 seeds, 128 samples per step, smoothed over 10 steps. Drag to read a probe telegram at that step.",
  },
  zh: {
    figTitle: "图 2 · 先退后一步，再把余量填回来",
    keys: { over_budget: "超预算比例", budget_use: "词数 ÷ 预算", reward: "训练奖励" },
    step: "步",
    probe: "GRPO 种子 0，预算 12，取不晚于这一步的最近一次评测",
    probeNames: ["气候", "Sunnyside", "阿波罗"],
    words: "词",
    reward: "奖励",
    caption:
      "3 个种子平均，每步 128 个样本，10 步滑动平均。拖动查看那一步的固定样本电报。",
  },
};

const W = 600;
const H = 220;
const PAD = { left: 44, right: 54, top: 16, bottom: 34 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;
const RANGE: Record<Key, [number, number]> = { over_budget: [0, 0.6], budget_use: [0.5, 1.25], reward: [0.1, 0.3] };

export function RetreatChart() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [key, setKey] = useState<Key>("budget_use");
  const [probe, setProbe] = useState(0);
  const [step, setStep] = useState(250);
  const [lo, hi] = RANGE[key];
  const x = (s: number) => PAD.left + (s / 250) * PW;
  const y = (v: number) => PAD.top + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * PH;
  const ticks = key === "over_budget" ? [0, 0.2, 0.4, 0.6] : key === "budget_use" ? [0.5, 0.75, 1, 1.25] : [0.1, 0.2, 0.3];
  const fmt = (v: number) => (key === "reward" ? v.toFixed(1) : `${Math.round(v * 100)}%`);
  const evo = DATA.probes[PROBES[probe]];
  const shown = [...evo].reverse().find((e) => e.step <= step) ?? evo[0];
  const idx = (algo: "grpo" | "ppo") => {
    const steps = DATA.curves[algo].steps;
    let best = 0;
    steps.forEach((s, i) => {
      if (Math.abs(s - step) < Math.abs(steps[best] - step)) best = i;
    });
    return best;
  };

  const onPointer = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    setStep(Math.round(Math.max(0, Math.min(250, ((sx - PAD.left) / PW) * 250))));
  };

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <Toggle items={(Object.keys(t.keys) as Key[]).map((k) => ({ id: k, text: t.keys[k] }))} value={key} onChange={setKey} />
      </div>
      <div className="ttt-fig__stage">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ display: "block", width: "100%", height: "auto", cursor: "crosshair", touchAction: "none" }}
          onPointerMove={(e) => onPointer(e.clientX, e.currentTarget)}
          onPointerDown={(e) => onPointer(e.clientX, e.currentTarget)}
          role="img"
          aria-label={t.figTitle}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke={key === "budget_use" && v === 1 ? "#111" : "#ececec"} strokeDasharray={key === "budget_use" && v === 1 ? "4 3" : undefined} />
              <text x={PAD.left - 8} y={y(v) + 3.5} textAnchor="end" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
                {fmt(v)}
              </text>
            </g>
          ))}
          {[0, 50, 100, 150, 200, 250].map((s) => (
            <text key={s} x={x(s)} y={PAD.top + PH + 15} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
              {s}
            </text>
          ))}
          <text x={PAD.left + PW / 2} y={H - 3} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.step}
          </text>
          <line x1={x(step)} x2={x(step)} y1={PAD.top} y2={PAD.top + PH} stroke="#dcdcdc" />
          {(["ppo", "grpo"] as const).map((algo) => {
            const c = DATA.curves[algo];
            const d = c[key].map((v, i) => `${i === 0 ? "M" : "L"}${x(c.steps[i]).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
            const last = c[key][c[key].length - 1];
            const i = idx(algo);
            return (
              <g key={algo}>
                <path d={d} fill="none" stroke={METHOD_COLOR[algo]} strokeWidth={1.8} />
                <circle cx={x(c.steps[i])} cy={y(c[key][i])} r={3} fill={METHOD_COLOR[algo]} />
                <text x={W - PAD.right + 6} y={y(last) + 3.5} fill={METHOD_COLOR[algo]} fontSize={10.5} fontFamily={MONO}>
                  {algo.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__readout">
          <span>
            {t.step}: <b>{step}</b>
          </span>
          {(["grpo", "ppo"] as const).map((algo) => (
            <span key={algo} className="ttt-fig__legend-item">
              <span className="ttt-fig__swatch" style={{ background: METHOD_COLOR[algo] }} />
              {algo.toUpperCase()}: {fmt(DATA.curves[algo][key][idx(algo)])}
            </span>
          ))}
        </div>
        <div style={{ padding: "8px 12px 10px", borderTop: "1px solid #ececec" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, fontFamily: MONO, fontSize: 11.5, color: MUTED }}>
            <span>{t.probe}</span>
            <Toggle items={t.probeNames.map((n, i) => ({ id: i, text: n }))} value={probe} onChange={setProbe} />
          </div>
          <div style={{ marginTop: 6, fontSize: 14, lineHeight: "22px" }}>{shown.text}</div>
          <div style={{ marginTop: 4, fontFamily: MONO, fontSize: 11.5, color: shown.words > 12 ? BAD : GOOD }}>
            {t.step} {shown.step} · {shown.words} {t.words} · {t.reward} {shown.reward.toFixed(2)}
          </div>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
