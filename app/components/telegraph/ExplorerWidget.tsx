import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, BUDGETS, GOOD, METHOD_COLOR, MONO, MUTED, loadEvolution, type Budget, type Evolution } from "./common";
import { Toggle } from "./DeskWidget";

type Algo = "grpo" | "dpo" | "ppo";
const STOP = new Set(
  "a an the of to in on at for and or but is are was were be been it that this with as by from which who has have had".split(" "),
);
const WORD = /[\p{L}\p{N}]+(?:[.,]\p{N}+)*/gu; // same rule as the reward's word counter
const AMBER = "#b87400";

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    another: string;
    budget: string;
    loading: string;
    failed: string;
    stage: (s: number | "base") => string;
    legend: { stop: string; digit: string; fresh: string; over: string };
    picked: string;
    cut: string;
    answered: (k: number, n: number) => string;
    q: string;
    gold: string;
    heard: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 4 · one passage through training, every step real",
    another: "another real sample ↻",
    budget: "budget",
    loading: "loading 4,800 real telegrams…",
    failed: "could not load the samples",
    stage: (s) => (s === "base" ? "base model" : s === 0 ? "SFT (step 0)" : `step ${s}`),
    legend: { stop: "stopword", digit: "has digits", fresh: "new since the row above", over: "past the budget" },
    picked: "click a row to see what the receiver answered",
    cut: "cut off",
    answered: (k, n) => `${k}/${n} answered`,
    q: "question",
    gold: "gold",
    heard: "receiver",
    caption:
      "Every row is what that checkpoint actually wrote (seed 0). First row: base model, before SFT.",
  },
  zh: {
    figTitle: "图 4 · 一段原文走过整个训练，每一步都是真实输出",
    another: "换一个真实样本 ↻",
    budget: "预算",
    loading: "正在加载 4,800 封真实电报…",
    failed: "样本加载失败",
    stage: (s) => (s === "base" ? "基座模型" : s === 0 ? "SFT（第 0 步）" : `第 ${s} 步`),
    legend: { stop: "停用词", digit: "含数字", fresh: "比上一行新出现的词", over: "超出预算" },
    picked: "点击某一行，查看接收方的回答",
    cut: "被截断",
    answered: (k, n) => `答对 ${k}/${n}`,
    q: "问题",
    gold: "标准答案",
    heard: "接收方",
    caption:
      "每一行都是那个检查点真实写出的电报（种子 0）。第一行：SFT 之前的基座模型。",
  },
};

function styled(text: string, prev: Set<string> | null, budget: number): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  let i = 0;
  for (const m of text.matchAll(WORD)) {
    const s = m.index ?? 0;
    if (s > at) out.push(text.slice(at, s));
    const w = m[0];
    const low = w.toLowerCase();
    const past = i >= budget;
    out.push(
      <span
        key={s}
        style={{
          color: past ? BAD : STOP.has(low) ? "#a8a8a8" : /\d/.test(w) ? AMBER : undefined,
          background: past ? "rgba(201,54,43,0.08)" : undefined,
          borderBottom: prev && !prev.has(low) ? `2px solid ${GOOD}` : undefined,
        }}
      >
        {w}
      </span>,
    );
    at = s + w.length;
    i += 1;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

const wordSet = (text: string) => new Set(Array.from(text.matchAll(WORD), (m) => m[0].toLowerCase()));

export function ExplorerWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [ev, setEv] = useState<Evolution | null>(null);
  const [err, setErr] = useState(false);
  const [algo, setAlgo] = useState<Algo>("grpo");
  const [budget, setBudget] = useState<Budget>(20);
  const [pid, setPid] = useState("p00000");
  const [sel, setSel] = useState<number | "base">(250);

  useEffect(() => {
    loadEvolution().then(setEv, () => setErr(true));
  }, []);

  const ids = useMemo(() => (ev ? Object.keys(ev.passages) : []), [ev]);
  const tl = ev?.timeline[algo];
  const rows = useMemo(() => {
    if (!tl) return [];
    let prev: Set<string> | null = null;
    return tl.steps.map((s) => {
      const r = tl.rows[`${pid}|${budget}|${s}`];
      const node = r ? styled(r[0], prev, budget) : null;
      if (r) prev = wordSet(r[0]);
      return { s, r, node };
    });
  }, [tl, pid, budget]);
  const shown = rows.find((x) => x.s === sel) ?? rows[rows.length - 1];
  const p = ev?.passages[pid];

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <button
          type="button"
          className="ttt-fig__btn ttt-fig__btn--action"
          disabled={!ev}
          onClick={() => {
            let next = pid;
            while (ids.length > 1 && next === pid) next = ids[Math.floor(Math.random() * ids.length)];
            setPid(next);
          }}
        >
          {t.another}
        </button>
      </div>
      <div className="ttt-fig__stage">
        <div style={{ padding: "12px 14px 6px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, fontFamily: MONO, fontSize: 12 }}>
          <Toggle items={(["grpo", "dpo", "ppo"] as Algo[]).map((a) => ({ id: a, text: a.toUpperCase() }))} value={algo} onChange={(a) => { setAlgo(a); setSel(a === "dpo" ? 77 : 250); }} />
          <Toggle items={BUDGETS.map((b) => ({ id: b, text: b }))} value={budget} onChange={setBudget} label={t.budget} />
        </div>
        {!ev ? (
          <div style={{ padding: "18px 14px", fontFamily: MONO, fontSize: 12, color: err ? BAD : MUTED }}>{err ? t.failed : t.loading}</div>
        ) : (
          <>
            <div style={{ padding: "0 14px 6px", fontFamily: MONO, fontSize: 11.5, color: MUTED, display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
              <span>{pid}</span>
              <span style={{ color: "#a8a8a8" }}>■ {t.legend.stop}</span>
              <span style={{ color: AMBER }}>■ {t.legend.digit}</span>
              <span style={{ color: GOOD }}>▁ {t.legend.fresh}</span>
              <span style={{ color: BAD }}>■ {t.legend.over}</span>
            </div>
            <div>
              {rows.map(({ s, r, node }) => {
                if (!r) return null;
                const [, words, fin, reward, , f1s] = r;
                const bad = words > budget || !fin;
                const on = shown?.s === s;
                const k = f1s.filter((f) => f >= 0.5).length;
                return (
                  <button
                    key={String(s)}
                    type="button"
                    onClick={() => setSel(s)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "86px 1fr",
                      gap: 10,
                      width: "100%",
                      textAlign: "left",
                      padding: "8px 14px",
                      border: 0,
                      borderTop: "1px solid #ececec",
                      background: on ? "#f4f4f4" : "transparent",
                      cursor: "pointer",
                      font: "inherit",
                      color: "#111",
                    }}
                  >
                    <span style={{ fontFamily: MONO, fontSize: 11.5, color: s === "base" ? MUTED : METHOD_COLOR[algo] }}>{t.stage(s)}</span>
                    <span>
                      <span style={{ fontSize: 14, lineHeight: "22px" }}>{node}</span>
                      <span style={{ display: "block", fontFamily: MONO, fontSize: 11, color: bad ? BAD : MUTED, marginTop: 2 }}>
                        {words}/{budget} · {!fin ? `${t.cut} · ` : ""}r = {reward.toFixed(2)} · {t.answered(k, f1s.length)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {shown?.r && p && (
              <div className="ttt-fig__readout" style={{ display: "block", padding: 0 }}>
                <div style={{ padding: "6px 12px", color: MUTED }}>
                  {t.picked} · <b style={{ color: "#111" }}>{t.stage(shown.s)}</b>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                  <thead>
                    <tr style={{ color: MUTED, textAlign: "left" }}>
                      <th style={{ padding: "4px 12px", fontWeight: 400 }}>{t.q}</th>
                      <th style={{ padding: "4px 8px", fontWeight: 400 }}>{t.gold}</th>
                      <th style={{ padding: "4px 12px 4px 8px", fontWeight: 400 }}>{t.heard}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.qas.map(([q, gold], i) => {
                      const ok = shown.r![5][i] >= 0.5;
                      return (
                        <tr key={i} style={{ borderTop: "1px solid #ececec" }}>
                          <td style={{ padding: "4px 12px", verticalAlign: "top", fontFamily: "var(--sans)", fontSize: 13 }}>{q}</td>
                          <td style={{ padding: "4px 8px", verticalAlign: "top" }}>{gold}</td>
                          <td style={{ padding: "4px 12px 4px 8px", verticalAlign: "top", color: ok ? GOOD : BAD }}>
                            {ok ? "✓ " : "✗ "}
                            {shown.r![4][i]}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
