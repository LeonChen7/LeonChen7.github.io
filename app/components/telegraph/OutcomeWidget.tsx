import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, DATA, GOOD, METHOD_LABEL, MONO, MUTED, type Case, type Method } from "./common";

type Kind = "answered" | "dropped" | "reader missed" | "scored wrong" | "over budget" | "cut off";
const KINDS: Kind[] = ["answered", "dropped", "reader missed", "scored wrong", "over budget", "cut off"];
const METHODS: Method[] = ["truncate", "sft", "grpo", "dpo", "ppo"];
const COLOR: Record<Kind, string> = {
  answered: GOOD,
  dropped: "#d4d4d4",
  "reader missed": "#b87400",
  "scored wrong": "#6b4fa0",
  "over budget": BAD,
  "cut off": "#7a1f18",
};
// which real case to show for a (method, outcome); falls back to any case of that outcome
const CASE_FOR: Record<Kind, Partial<Record<Method, string>> & { any: string }> = {
  answered: { any: "grpo-answered" },
  dropped: { dpo: "dpo-dropped", truncate: "truncate-dropped", any: "grpo-dropped" },
  "reader missed": { any: "grpo-reader" },
  "scored wrong": { any: "grpo-scored" },
  "over budget": { ppo: "ppo-over", sft: "ppo-over", any: "grpo-over" },
  "cut off": { any: "ppo-cut" },
};

const COPY: Record<
  BlogLang,
  { figTitle: string; kinds: Record<Kind, string>; note: Record<string, string>; q: string; gold: string; heard: string; words: (c: Case) => string; caption: string; click: string }
> = {
  en: {
    figTitle: "fig 6 · where every question went",
    kinds: {
      answered: "answered",
      dropped: "not in the telegram",
      "reader missed": "in it, reader missed",
      "scored wrong": "right, scored wrong",
      "over budget": "over budget",
      "cut off": "cut off",
    },
    note: {
      "grpo-answered": "No sentences, no articles, the exact phrase kept.",
      "grpo-dropped": "Same passage at 20 words. The theme didn't make the cut.",
      "dpo-dropped": "5 words for a budget of 12. The voyager is gone, so the reader makes one up.",
      "truncate-dropped": "The first 12 words, articles and all. Never reaches the designer.",
      "grpo-reader": "All the names, none of the relations. The reader picks the wrong one.",
      "grpo-scored": "Correct, scored 0: 1950s-1970s becomes one token, 1950s1970s.",
      "grpo-over": "13 by the counter, 11 by spaces: each year range counts twice.",
      "ppo-over": "Still writing SFT-length paragraphs.",
      "ppo-cut": "Lists the species, then lists them again, until the limit cuts it off.",
    },
    q: "question",
    gold: "gold",
    heard: "receiver",
    words: (c) => `${METHOD_LABEL.en[c.method]} · budget ${c.budget} · ${c.words} counted words${c.wsWords !== c.words ? ` (${c.wsWords} by spaces)` : ""}${c.finished ? "" : " · cut off"} · reward ${c.reward.toFixed(2)}`,
    click: "click a segment for a real example",
    caption:
      "100 passages × 3 budgets × 3 seeds, reader Qwen3-1.7B. “Right, scored wrong” = a looser match would accept it.",
  },
  zh: {
    figTitle: "图 6 · 每个问题的去向",
    kinds: {
      answered: "答对",
      dropped: "电报里没有",
      "reader missed": "有，但读者没答对",
      "scored wrong": "答对了，算错了",
      "over budget": "超预算",
      "cut off": "被截断",
    },
    note: {
      "grpo-answered": "没有句子，没有冠词，关键短语原样保留。",
      "grpo-dropped": "同一段，20 词预算。主题没挤进去。",
      "dpo-dropped": "12 词预算只写 5 个词。航海家没了，读者就自己编一个。",
      "truncate-dropped": "前 12 个词，连冠词一起照抄。到不了设计师那儿。",
      "grpo-reader": "名字全在，关系全没。读者挑错了名字。",
      "grpo-scored": "答对了却是 0 分：1950s-1970s 被粘成一个 token，1950s1970s。",
      "grpo-over": "计数器说 13，按空格是 11：每个年份区间都算两次。",
      "ppo-over": "还在写 SFT 那么长的段落。",
      "ppo-cut": "把物种列一遍，再列一遍，直到被长度上限截断。",
    },
    q: "问题",
    gold: "标准答案",
    heard: "接收方",
    words: (c) => `${METHOD_LABEL.zh[c.method]} · 预算 ${c.budget} · 计数 ${c.words} 词${c.wsWords !== c.words ? `（按空格 ${c.wsWords} 词）` : ""}${c.finished ? "" : " · 被截断"} · 奖励 ${c.reward.toFixed(2)}`,
    click: "点击色块查看真实例子",
    caption:
      "100 段 × 3 个预算 × 3 个种子，读者 Qwen3-1.7B。“答对了，算错了” = 放宽匹配就会算对。",
  },
};

const W = 600;
const ROW = 26;
const LEFT = 70;
const H = METHODS.length * ROW + 10;

export function OutcomeWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [sel, setSel] = useState<{ m: Method; k: Kind }>({ m: "grpo", k: "reader missed" });
  const key = CASE_FOR[sel.k][sel.m] ?? CASE_FOR[sel.k].any;
  const c = DATA.casebook.find((x) => x.key === key)!;

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span className="muted">{t.click}</span>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {METHODS.map((m, mi) => {
            const o = DATA.outcomes[m];
            let at = LEFT;
            const yy = 6 + mi * ROW;
            return (
              <g key={m}>
                <text x={LEFT - 8} y={yy + 14} textAnchor="end" fill="#111" fontSize={11} fontFamily={MONO}>
                  {METHOD_LABEL[lang][m]}
                </text>
                {KINDS.map((k) => {
                  const w = (o[k] ?? 0) * (W - LEFT - 6);
                  const x0 = at;
                  at += w;
                  if (w <= 0) return null;
                  const on = sel.m === m && sel.k === k;
                  return (
                    <g key={k} onClick={() => setSel({ m, k })} style={{ cursor: "pointer" }}>
                      <rect x={x0} y={yy} width={w} height={ROW - 8} fill={COLOR[k]} fillOpacity={on ? 1 : 0.8} stroke={on ? "#111" : "#fff"} strokeWidth={on ? 1.5 : 1} />
                      {w > 30 && (
                        <text x={x0 + w / 2} y={yy + 13} textAnchor="middle" fill={k === "dropped" ? "#333" : "#fff"} fontSize={9.5} fontFamily={MONO} pointerEvents="none">
                          {Math.round((o[k] ?? 0) * 100)}%
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__readout">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className="ttt-fig__legend-item ttt-fig__btn"
              style={{ color: sel.k === k ? "#111" : MUTED, fontSize: 11.5 }}
              onClick={() => setSel({ m: sel.m, k })}
            >
              <span className="ttt-fig__swatch" style={{ background: COLOR[k], height: 8 }} />
              {t.kinds[k]}
            </button>
          ))}
        </div>
        <div style={{ padding: "10px 14px 12px", borderTop: "1px solid #ececec" }}>
          <div style={{ fontFamily: MONO, fontSize: 11.5, color: MUTED }}>
            {t.kinds[sel.k]} · {t.words(c)}
          </div>
          <div style={{ marginTop: 6, fontSize: 15, lineHeight: "24px", color: c.words > c.budget || !c.finished ? BAD : "#111" }}>“{c.text}”</div>
          {c.q && (
            <div style={{ marginTop: 6, fontFamily: MONO, fontSize: 11.5, lineHeight: "18px" }}>
              <div>
                <span className="muted">{t.q}:</span> {c.q}
              </div>
              <div>
                <span className="muted">{t.gold}:</span> {c.gold} · <span className="muted">{t.heard}:</span>{" "}
                <span style={{ color: (c.f1 ?? 0) >= 0.5 ? GOOD : BAD }}>
                  {c.ans} (F1 {c.f1?.toFixed(2)})
                </span>
              </div>
            </div>
          )}
          <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: "21px", color: "#333" }}>{t.note[c.key]}</p>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
