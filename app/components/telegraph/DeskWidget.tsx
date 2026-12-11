import { useState, type ReactNode } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, BUDGETS, DATA, GOOD, METHOD_LABEL, MONO, MUTED, type Budget, type Method } from "./common";

const METHODS: Method[] = ["truncate", "sft", "grpo", "dpo", "ppo"];
const NAMES: Record<BlogLang, string[]> = {
  en: ["Sunnyside", "Super Bowl 50", "Mombasa"],
  zh: ["Sunnyside 社区", "第 50 届超级碗", "蒙巴萨"],
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    budget: string;
    showPassage: string;
    hidePassage: string;
    words: string;
    over: (n: number, b: number) => string;
    cut: string;
    paid: (n: number, b: number, r: number) => string;
    q: string;
    gold: string;
    heard: string;
    gated: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 0 · the telegraph desk",
    budget: "budget",
    showPassage: "show the passage",
    hidePassage: "hide the passage",
    words: "words",
    over: (n, b) => `${n} words for a budget of ${b}: over the edge, reward 0`,
    cut: "never stopped by itself (cut off at 96 tokens): reward 0",
    paid: (n, b, r) => `${n} of ${b} words: within budget, reward = mean F1 = ${r.toFixed(2)}`,
    q: "question",
    gold: "gold",
    heard: "receiver",
    gated: "the receiver still answers, but none of it is paid",
    caption:
      "Real outputs, seed 0. Three passages I picked; fig 4 samples at random. Underline = counted word, red = past the budget, ✓ = F1 ≥ 0.5.",
  },
  zh: {
    figTitle: "图 0 · 电报柜台",
    budget: "预算",
    showPassage: "显示原文",
    hidePassage: "收起原文",
    words: "词",
    over: (n, b) => `预算 ${b} 词，写了 ${n} 词：掉下悬崖，奖励为 0`,
    cut: "没有自己停下来（在 96 个 token 处被截断）：奖励为 0",
    paid: (n, b, r) => `${b} 词预算用了 ${n} 词：没超预算，奖励 = 平均 F1 = ${r.toFixed(2)}`,
    q: "问题",
    gold: "标准答案",
    heard: "接收方",
    gated: "接收方照样回答，但一分都不算",
    caption:
      "真实输出，种子 0。三段是我挑的，图 4 随机抽。下划线 = 计数的词，红色 = 超出预算，✓ = F1 ≥ 0.5。",
  },
};

function Toggle<T extends string | number>({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: T; text: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div className="ttt-fig__group" role="group">
      {label && <span className="muted">{label}:</span>}
      {items.map((it) => (
        <button
          key={String(it.id)}
          type="button"
          className={value === it.id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
          aria-pressed={value === it.id}
          onClick={() => onChange(it.id)}
        >
          {it.text}
        </button>
      ))}
    </div>
  );
}

export { Toggle };

export function DeskWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [pi, setPi] = useState(0);
  const [budget, setBudget] = useState<Budget>(12);
  const [method, setMethod] = useState<Method>("grpo");
  const [open, setOpen] = useState(false);

  const p = DATA.desk[pi];
  const tg = p.tele[`${method}-${budget}`];
  const over = tg.words > budget;
  const gated = over || !tg.finished;

  // the text, with each counted word underlined and the ones past the budget in red
  const parts: ReactNode[] = [];
  let at = 0;
  tg.spans.forEach(([s, e], i) => {
    if (s > at) parts.push(<span key={`g${i}`}>{tg.text.slice(at, s)}</span>);
    const past = i >= budget;
    parts.push(
      <span
        key={`w${i}`}
        style={{
          borderBottom: `2px solid ${past ? BAD : "#cfd8dc"}`,
          color: past ? BAD : undefined,
          background: past ? "rgba(201,54,43,0.07)" : undefined,
        }}
      >
        {tg.text.slice(s, e)}
      </span>,
    );
    at = e;
  });
  if (at < tg.text.length) parts.push(<span key="tail">{tg.text.slice(at)}</span>);

  const cells = Math.max(budget, tg.words);
  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <Toggle items={NAMES[lang].map((n, i) => ({ id: i, text: n }))} value={pi} onChange={setPi} />
      </div>
      <div className="ttt-fig__stage">
        <div style={{ padding: "12px 14px 4px", display: "flex", flexDirection: "column", gap: 8, fontFamily: MONO, fontSize: 12 }}>
          <Toggle
            items={METHODS.map((m) => ({ id: m, text: METHOD_LABEL[lang][m] }))}
            value={method}
            onChange={setMethod}
          />
          <Toggle items={BUDGETS.map((b) => ({ id: b, text: b }))} value={budget} onChange={setBudget} label={t.budget} />
        </div>
        <div style={{ padding: "6px 14px 10px" }}>
          <div style={{ fontSize: 15, lineHeight: "26px", minHeight: 52 }}>{parts}</div>
          <svg viewBox={`0 0 600 22`} style={{ display: "block", width: "100%", height: "auto", marginTop: 6 }} aria-hidden>
            {Array.from({ length: cells }, (_, i) => {
              const w = 600 / Math.max(cells, 30);
              const used = i < tg.words;
              const past = i >= budget;
              return (
                <rect
                  key={i}
                  x={i * w + 1}
                  y={4}
                  width={w - 2}
                  height={14}
                  rx={2}
                  fill={used ? (past ? BAD : GOOD) : "#ffffff"}
                  fillOpacity={used ? (past ? 0.85 : 0.75) : 1}
                  stroke={used ? "none" : "#cfcfcf"}
                />
              );
            })}
            <line
              x1={(600 / Math.max(cells, 30)) * budget}
              x2={(600 / Math.max(cells, 30)) * budget}
              y1={0}
              y2={22}
              stroke="#111"
              strokeWidth={1.5}
            />
          </svg>
          <div style={{ fontFamily: MONO, fontSize: 12, marginTop: 6, color: gated ? BAD : GOOD }}>
            {!tg.finished ? t.cut : over ? t.over(tg.words, budget) : t.paid(tg.words, budget, tg.reward)}
          </div>
        </div>
        <div className="ttt-fig__readout" style={{ display: "block", padding: 0 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
            <thead>
              <tr style={{ color: MUTED, textAlign: "left" }}>
                <th style={{ padding: "6px 12px", fontWeight: 400 }}>{t.q}</th>
                <th style={{ padding: "6px 8px", fontWeight: 400 }}>{t.gold}</th>
                <th style={{ padding: "6px 12px 6px 8px", fontWeight: 400 }}>{t.heard}</th>
              </tr>
            </thead>
            <tbody>
              {p.qas.map((qa, i) => {
                const ok = tg.f1s[i] >= 0.5;
                return (
                  <tr key={i} style={{ borderTop: "1px solid #ececec", opacity: gated ? 0.45 : 1 }}>
                    <td style={{ padding: "5px 12px", verticalAlign: "top", fontFamily: "var(--sans)", fontSize: 13 }}>{qa.q}</td>
                    <td style={{ padding: "5px 8px", verticalAlign: "top" }}>{qa.gold}</td>
                    <td style={{ padding: "5px 12px 5px 8px", verticalAlign: "top", color: ok ? GOOD : BAD }}>
                      {ok ? "✓ " : "✗ "}
                      {tg.answers[i]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {gated && <div style={{ padding: "4px 12px 8px", color: BAD }}>{t.gated}</div>}
        </div>
        <div style={{ padding: "8px 14px", borderTop: "1px solid #ececec", fontSize: 13, lineHeight: "20px", color: MUTED }}>
          <button type="button" className="ttt-fig__btn--action ttt-fig__btn" onClick={() => setOpen(!open)} style={{ fontFamily: MONO, fontSize: 12 }}>
            {open ? t.hidePassage : t.showPassage}
          </button>
          {open && <p style={{ margin: "6px 0 0" }}>{p.context}</p>}
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
