import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BUDGETS, DATA, METHOD_COLOR, METHOD_LABEL, MONO, MUTED, type Budget, type Method } from "./common";
import { Toggle } from "./DeskWidget";

type Reader = "1.7B" | "4B" | "0.6B";
const ORDER: Method[] = ["prompt", "bestof8", "sft", "ppo", "dpo", "grpo"];

const COPY: Record<BlogLang, { figTitle: string; readers: Record<Reader, string>; budget: string; trunc: string; caption: string }> = {
  en: {
    figTitle: "fig 5 · reward per budget, and who is reading",
    readers: { "1.7B": "Qwen3-1.7B (trained against)", "4B": "Qwen3-4B (stronger)", "0.6B": "Qwen3-0.6B (the clerk's own base)" },
    budget: "budget",
    trunc: "truncate",
    caption:
      "All 300 held-out passages. Bars: mean of 3 seeds, ± 1 sd. Black tick: truncation.",
  },
  zh: {
    figTitle: "图 5 · 每个预算下的奖励，以及谁在读",
    readers: { "1.7B": "Qwen3-1.7B（训练时用的）", "4B": "Qwen3-4B（更强）", "0.6B": "Qwen3-0.6B（写电报模型自己的基座）" },
    budget: "预算",
    trunc: "截断",
    caption:
      "全部 300 段测试原文。柱子：3 个种子平均 ± 1 个标准差。黑色短横：截断。",
  },
};

const W = 600;
const H = 240;
const PAD = { left: 40, right: 12, top: 16, bottom: 40 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;
const YMAX = 0.4;

export function ScoreChart() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [reader, setReader] = useState<Reader>("1.7B");
  const [hover, setHover] = useState<{ m: Method; b: Budget } | null>({ m: "grpo", b: 12 });
  const board = DATA.score[reader];
  const methods = ORDER.filter((m) => board[m]);
  const gw = PW / 3;
  const bw = (gw - 30) / methods.length;
  const y = (v: number) => PAD.top + (1 - v / YMAX) * PH;
  const val = (m: Method, b: Budget) => board[m][String(b)] ?? [0, 0];

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <Toggle items={(["1.7B", "4B", "0.6B"] as Reader[]).map((r) => ({ id: r, text: r }))} value={reader} onChange={setReader} />
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {[0, 0.1, 0.2, 0.3, 0.4].map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#ececec" />
              <text x={PAD.left - 8} y={y(v) + 3.5} textAnchor="end" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          {BUDGETS.map((b, gi) => {
            const gx = PAD.left + gi * gw + 15;
            const tr = val("truncate", b)[0];
            return (
              <g key={b}>
                {methods.map((m, mi) => {
                  const [mean, sd] = val(m, b);
                  const bx = gx + mi * bw;
                  const on = hover?.m === m && hover?.b === b;
                  return (
                    <g key={m} onPointerEnter={() => setHover({ m, b })} style={{ cursor: "pointer" }}>
                      <rect x={bx + 2} y={y(mean)} width={bw - 4} height={PAD.top + PH - y(mean)} fill={METHOD_COLOR[m]} fillOpacity={on ? 1 : 0.8} />
                      {sd > 0 && (
                        <line x1={bx + bw / 2} x2={bx + bw / 2} y1={y(mean + sd)} y2={y(Math.max(0, mean - sd))} stroke="#111" strokeWidth={1} />
                      )}
                      <rect x={bx} y={PAD.top} width={bw} height={PH} fill="transparent" />
                    </g>
                  );
                })}
                <line x1={gx - 4} x2={gx + methods.length * bw + 4} y1={y(tr)} y2={y(tr)} stroke="#111" strokeWidth={2} />
                <text x={gx + (methods.length * bw) / 2} y={PAD.top + PH + 16} textAnchor="middle" fill={MUTED} fontSize={11} fontFamily={MONO}>
                  {t.budget} {b}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__readout">
          {methods.map((m) => (
            <span key={m} className="ttt-fig__legend-item" style={{ fontWeight: hover?.m === m ? 600 : 400 }}>
              <span className="ttt-fig__swatch" style={{ background: METHOD_COLOR[m], height: 8 }} />
              {METHOD_LABEL[lang][m]}
            </span>
          ))}
          <span className="ttt-fig__legend-item">
            <span className="ttt-fig__swatch" style={{ background: "#111" }} />
            {t.trunc}
          </span>
        </div>
        {hover && board[hover.m] && (
          <div className="ttt-fig__readout" style={{ borderTop: "1px solid #ececec" }}>
            <span>
              {METHOD_LABEL[lang][hover.m]} @ {hover.b}: <b>{val(hover.m, hover.b)[0].toFixed(3)}</b>
              {val(hover.m, hover.b)[1] > 0 && ` ± ${val(hover.m, hover.b)[1].toFixed(3)}`}
            </span>
            <span className="muted">
              {t.trunc}: {val("truncate", hover.b)[0].toFixed(3)}
            </span>
            <span className="muted">{t.readers[reader]}</span>
          </div>
        )}
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
