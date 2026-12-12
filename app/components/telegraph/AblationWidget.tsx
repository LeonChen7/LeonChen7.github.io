import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, DATA, GOOD, MONO, MUTED, type AblateKey, type Ablation } from "./common";
import { Toggle } from "./DeskWidget";

const A = DATA.ablate;
const ABL = "#c2410c";
const TABS: Ablation[] = ["nosft", "drgrpo", "glueguard", "softgate"];
const DEFAULT_KEY: Record<Ablation, AblateKey> = { nosft: "reward", drgrpo: "grad_norm", glueguard: "reward", softgate: "over_budget" };
const CASE_Q: Partial<Record<Ablation, number>> = { nosft: 0, drgrpo: 3, softgate: 2 };
const RANGE: Record<AblateKey, [number, number]> = { reward: [0, 0.3], over_budget: [0, 1], grad_norm: [0, 1.6] };
const TICKS: Record<AblateKey, number[]> = { reward: [0, 0.1, 0.2, 0.3], over_budget: [0, 0.25, 0.5, 0.75, 1], grad_norm: [0, 0.5, 1, 1.5] };

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    tabs: Record<Ablation, string>;
    keys: Record<AblateKey, string>;
    step: string;
    clip: string;
    grpo: string;
    finalHead: string;
    budget: (b: string) => string;
    rowLabel: Record<Ablation, string[]>;
    q: string;
    gold: string;
    heard: string;
    meta: (words: number, budget: number, reward: number) => string;
    softMeta: (words: number, budget: number, f1: number, soft: number) => string;
    soft: { price: string; margin: string; over: string; grpo: string; mine: string };
    glue: {
      fired: (f: number, t: number, flipped: number) => string;
      real: string;
      glued: string;
      once: string;
      cjk: (n: number) => string;
    };
    caption: Record<Ablation, string>;
  }
> = {
  en: {
    figTitle: "fig 7 · four knobs, one seed each",
    tabs: { nosft: "no SFT", drgrpo: "Dr. GRPO (no ÷σ)", glueguard: "glue guard", softgate: "soft gate" },
    keys: { reward: "training reward", over_budget: "over budget", grad_norm: "grad norm (pre-clip)" },
    step: "step",
    clip: "clip",
    grpo: "GRPO, 3 seeds",
    finalHead: "final eval reward, hard gate · band = GRPO's 3 seeds",
    budget: (b) => `${b} words`,
    rowLabel: {
      nosft: ["no SFT · step 0", "no SFT · step 50", "no SFT · step 250", "GRPO · step 250"],
      drgrpo: ["SFT (start)", "Dr. GRPO · step 250", "GRPO · step 250"],
      glueguard: [],
      softgate: ["GRPO · step 250", "soft gate · step 250"],
    },
    q: "Q",
    gold: "gold",
    heard: "reader",
    meta: (w, b, r) => `${w} / ${b} words · reward ${r.toFixed(2)}`,
    softMeta: (w, b, f, s) => `${w} / ${b} words · soft pay ${s.toFixed(2)} · hard pay ${(w > b ? 0 : f).toFixed(2)}`,
    soft: { price: "price of 1 extra word", margin: "median words left unused", over: "over budget (final eval)", grpo: "GRPO", mine: "soft gate" },
    glue: {
      fired: (f, t, fl) =>
        `The guard fired on ${f} of ${t.toLocaleString("en")} training telegrams (${((f / t) * 100).toFixed(2)}%). ${fl} of them lost their pay.`,
      real: "mostly real long words",
      glued: "real glue, each seen once",
      once: "×1",
      cjk: (n) => `Separately, ${n} sampled telegrams slipped into Chinese, which the counter reads as one word per run. Flat over training and almost never in greedy evals: a loophole nobody has found yet.`,
    },
    caption: {
      nosft:
        "GRPO from the base model, same everything else. Curves smoothed over 10 steps. Bars: the scoreboard's 300 passages. Example: the 100-passage eval run during training.",
      drgrpo:
        "Only the ÷σ half of Dr. GRPO; length normalization untouched. Grad norm is measured before clipping at 1.0.",
      glueguard:
        "Guard: a word longer than 16 characters costs ⌈length / 6⌉ words. Counts from all 32,000 sampled training telegrams.",
      softgate:
        "Soft gate: going over pays F1 − extra words ÷ budget instead of 0. Its training reward is that softer score, so the curve sits higher by construction. The final eval scores every run with the hard gate.",
    },
  },
  zh: {
    figTitle: "图 7 · 四个旋钮，各一个种子",
    tabs: { nosft: "不做 SFT", drgrpo: "Dr. GRPO（不除 σ）", glueguard: "防粘连", softgate: "软门槛" },
    keys: { reward: "训练奖励", over_budget: "超预算比例", grad_norm: "梯度范数（裁剪前）" },
    step: "步",
    clip: "裁剪",
    grpo: "GRPO，3 个种子",
    finalHead: "最终评测奖励（硬门槛）· 色带 = GRPO 的 3 个种子",
    budget: (b) => `${b} 词`,
    rowLabel: {
      nosft: ["不做 SFT · 第 0 步", "不做 SFT · 第 50 步", "不做 SFT · 第 250 步", "GRPO · 第 250 步"],
      drgrpo: ["SFT（起点）", "Dr. GRPO · 第 250 步", "GRPO · 第 250 步"],
      glueguard: [],
      softgate: ["GRPO · 第 250 步", "软门槛 · 第 250 步"],
    },
    q: "问题",
    gold: "标准答案",
    heard: "接收方",
    meta: (w, b, r) => `${w} / ${b} 词 · 奖励 ${r.toFixed(2)}`,
    softMeta: (w, b, f, s) => `${w} / ${b} 词 · 软门槛得 ${s.toFixed(2)} · 硬门槛得 ${(w > b ? 0 : f).toFixed(2)}`,
    soft: { price: "多写 1 个词的代价", margin: "没用掉的词数（中位数）", over: "超预算比例（最终评测）", grpo: "GRPO", mine: "软门槛" },
    glue: {
      fired: (f, t, fl) =>
        `防粘连规则在 ${t.toLocaleString("en")} 封训练电报里只触发了 ${f} 次（${((f / t) * 100).toFixed(2)}%），其中 ${fl} 封因此丢了奖励。`,
      real: "大多是真的长单词",
      glued: "真正的粘连，每个只出现一次",
      once: "×1",
      cjk: (n) => `另外，有 ${n} 封采样电报中途写成了中文，而计数器把一串连着的汉字当成一个词。整个训练里频率不变，贪心评测里几乎从不出现：一个还没被发现的漏洞。`,
    },
    caption: {
      nosft: "直接从基座模型做 GRPO，其他全部不变。曲线 10 步滑动平均。条形图：记分牌用的 300 段文章。例子：训练中那个 100 段的评测。",
      drgrpo: "只去掉了 Dr. GRPO 里“除以 σ”这一半，长度归一化没动。梯度范数是裁剪（上限 1.0）之前的值。",
      glueguard: "规则：超过 16 个字符的词按 ⌈长度 / 6⌉ 个词计。统计来自全部 32,000 封训练采样电报。",
      softgate: "软门槛：超预算不再是 0 分，而是 F1 − 超出词数 ÷ 预算。它的训练奖励就是这个更宽松的分数，所以曲线天然偏高。最终评测对所有组都用硬门槛打分。",
    },
  },
};

const W = 600;
const H = 200;
const PAD = { left: 44, right: 16, top: 14, bottom: 32 };
const PW = W - PAD.left - PAD.right;
const PH = H - PAD.top - PAD.bottom;

export function AblationWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [tab, setTab] = useState<Ablation>("nosft");
  const [key, setKey] = useState<AblateKey>("reward");
  const pick = (a: Ablation) => {
    setTab(a);
    setKey(DEFAULT_KEY[a]);
  };
  const [lo, hi] = RANGE[key];
  const x = (s: number) => PAD.left + (s / 250) * PW;
  const y = (v: number) => PAD.top + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * PH;
  const fmt = (v: number) => (key === "over_budget" ? `${Math.round(v * 100)}%` : key === "reward" ? v.toFixed(1) : v.toFixed(1));
  const line = (vs: number[]) => vs.map((v, i) => `${i === 0 ? "M" : "L"}${x(A.steps[i]).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const band = A.curves.grpo[key];
  const area =
    band.hi.map((v, i) => `${i === 0 ? "M" : "L"}${x(A.steps[i]).toFixed(1)},${y(v).toFixed(1)}`).join(" ") +
    [...band.lo]
      .map((v, i) => [v, i] as const)
      .reverse()
      .map(([v, i]) => `L${x(A.steps[i]).toFixed(1)},${y(v).toFixed(1)}`)
      .join(" ") +
    "Z";
  const mine = A.curves[tab][key];
  const seeds = ["grpo-s0", "grpo-s1", "grpo-s2"].map((s) => A.final[s]);
  const c = A.cases[tab];
  const qi = CASE_Q[tab];

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <Toggle items={TABS.map((a) => ({ id: a, text: t.tabs[a] }))} value={tab} onChange={pick} />
      </div>
      <div className="ttt-fig__stage">
        <div style={{ padding: "8px 12px 0" }}>
          <Toggle items={(Object.keys(t.keys) as AblateKey[]).map((k) => ({ id: k, text: t.keys[k] }))} value={key} onChange={setKey} />
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {TICKS[key].map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#ececec" />
              <text x={PAD.left - 8} y={y(v) + 3.5} textAnchor="end" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
                {fmt(v)}
              </text>
            </g>
          ))}
          {key === "grad_norm" && (
            <g>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(1)} y2={y(1)} stroke="#111" strokeDasharray="4 3" />
              <text x={PAD.left + 6} y={y(1) + 14} textAnchor="start" fill="#111" fontSize={10.5} fontFamily={MONO}>
                {t.clip} 1.0
              </text>
            </g>
          )}
          {[0, 50, 100, 150, 200, 250].map((s) => (
            <text key={s} x={x(s)} y={PAD.top + PH + 15} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
              {s}
            </text>
          ))}
          <text x={PAD.left + PW / 2} y={H - 3} textAnchor="middle" fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.step}
          </text>
          <path d={area} fill={GOOD} fillOpacity={0.18} />
          <path d={line(band.mean)} fill="none" stroke={GOOD} strokeWidth={1.6} />
          <path d={line(mine)} fill="none" stroke={ABL} strokeWidth={2} />
        </svg>
        <div className="ttt-fig__readout">
          <span className="ttt-fig__legend-item">
            <span className="ttt-fig__swatch" style={{ background: GOOD, opacity: 0.6 }} />
            {t.grpo}
          </span>
          <span className="ttt-fig__legend-item">
            <span className="ttt-fig__swatch" style={{ background: ABL }} />
            {t.tabs[tab]}
          </span>
        </div>

        <div style={{ padding: "10px 14px 12px", borderTop: "1px solid #ececec" }}>
          <div style={{ fontFamily: MONO, fontSize: 11.5, color: MUTED, marginBottom: 6 }}>{t.finalHead}</div>
          {(["12", "20", "30"] as const).map((b) => {
            const lo_ = Math.min(...seeds.map((s) => s[b]));
            const hi_ = Math.max(...seeds.map((s) => s[b]));
            const v = A.final[tab][b];
            const pct = (u: number) => `${(u / 0.4) * 100}%`;
            return (
              <div key={b} style={{ display: "grid", gridTemplateColumns: "58px 1fr 136px", alignItems: "center", gap: 8, height: 22 }}>
                <span style={{ fontFamily: MONO, fontSize: 11.5 }}>{t.budget(b)}</span>
                <div style={{ position: "relative", height: 14, background: "#f4f4f4" }}>
                  <div style={{ position: "absolute", left: pct(lo_), width: `calc(${pct(hi_ - lo_)} + 2px)`, top: 0, bottom: 0, background: GOOD, opacity: 0.35 }} />
                  <div style={{ position: "absolute", left: 0, width: pct(v), top: 5, height: 4, background: ABL }} />
                  <div style={{ position: "absolute", left: `calc(${pct(v)} - 1px)`, width: 3, top: 1, bottom: 1, background: ABL }} />
                </div>
                <span style={{ fontFamily: MONO, fontSize: 11, color: MUTED, whiteSpace: "nowrap" }}>
                  <span style={{ color: ABL }}>{v.toFixed(3)}</span> · {lo_.toFixed(3)}–{hi_.toFixed(3)}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ padding: "10px 14px 12px", borderTop: "1px solid #ececec" }}>
          {tab === "glueguard" ? (
            <div style={{ fontSize: 14, lineHeight: "22px" }}>
              <div>{t.glue.fired(A.glue.fired, A.glue.total, A.glue.flipped)}</div>
              <div style={{ marginTop: 8, fontFamily: MONO, fontSize: 11.5, color: MUTED }}>{t.glue.real}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                {A.glue.real.map(([w, n]) => (
                  <span key={w} style={{ fontFamily: MONO, fontSize: 12, border: "1px solid #dcdcdc", padding: "1px 6px" }}>
                    {w} <span style={{ color: MUTED }}>×{n}</span>
                  </span>
                ))}
              </div>
              <div style={{ marginTop: 8, fontFamily: MONO, fontSize: 11.5, color: MUTED }}>{t.glue.glued}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                {A.glue.glued.map(([w]) => (
                  <span key={w} style={{ fontFamily: MONO, fontSize: 12, border: `1px solid ${BAD}`, color: BAD, padding: "1px 6px", wordBreak: "break-all" }}>
                    {w}
                  </span>
                ))}
              </div>
              <div style={{ marginTop: 10, fontSize: 13.5, lineHeight: "21px", color: "#333" }}>{t.glue.cjk(A.glue.cjk)}</div>
            </div>
          ) : (
            <div>
              {tab === "softgate" && <SoftTable />}
              {qi !== undefined && (
                <div style={{ fontFamily: MONO, fontSize: 11.5, lineHeight: "18px" }}>
                  <span className="muted">{t.q}:</span> {c.qas[qi].q} · <span className="muted">{t.gold}:</span> {c.qas[qi].gold}
                </div>
              )}
              {c.rows.map((r, i) => {
                const over = r.words > c.budget;
                const ans = qi !== undefined ? r.answers[qi] : "";
                const right = ans && c.qas[qi!].gold.toLowerCase().includes(ans.toLowerCase()) && ans !== "unknown";
                return (
                  <div key={i} style={{ marginTop: 10 }}>
                    <div style={{ fontFamily: MONO, fontSize: 11.5, color: MUTED }}>
                      {t.rowLabel[tab][i]} · {tab === "softgate" ? t.softMeta(r.words, c.budget, r.f1, r.reward) : t.meta(r.words, c.budget, r.reward)}
                      {qi !== undefined && (
                        <>
                          {" "}
                          · {t.heard}: <span style={{ color: right ? GOOD : BAD }}>{ans}</span>
                        </>
                      )}
                    </div>
                    <div style={{ marginTop: 2, fontSize: 14, lineHeight: "22px", color: over ? BAD : "#111", wordBreak: "break-word" }}>“{r.text}”</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption[tab]}</figcaption>
    </figure>
  );
}

function SoftTable() {
  const { lang } = useBlogLang();
  const t = COPY[lang].soft;
  const B = ["12", "20", "30"] as const;
  const range = (vs: number[], unit = "") => {
    const lo = Math.min(...vs);
    const hi = Math.max(...vs);
    return lo === hi ? `${lo}${unit}` : `${lo}–${hi}${unit}`;
  };
  const p = (v: number) => Math.round(v * 100);
  const seeds = ["grpo-s0", "grpo-s1", "grpo-s2"].map((s) => A.final[s]);
  const rows: [string, (b: (typeof B)[number]) => [string, string]][] = [
    [t.price, (b) => ["", (1 / Number(b)).toFixed(3)]],
    [t.margin, (b) => [range(A.soft.grpo.map((g) => g[b])), String(A.soft.softgate[b])]],
    [t.over, (b) => [range(seeds.map((s) => p(s.over_by[b])), "%"), `${p(A.final.softgate.over_by[b])}%`]],
  ];
  const grid = { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, fontFamily: MONO, fontSize: 12, textAlign: "center" as const };
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ ...grid, color: MUTED, fontSize: 11.5 }}>
        {B.map((b) => (
          <span key={b}>N = {b}</span>
        ))}
      </div>
      {rows.map(([label, val]) => (
        <div key={label} style={{ borderTop: "1px solid #ececec", padding: "4px 0" }}>
          <div style={{ fontFamily: MONO, fontSize: 11, color: MUTED }}>{label}</div>
          <div style={grid}>
            {B.map((b) => {
              const [g, m] = val(b);
              return (
                <span key={b}>
                  {g ? (
                    <>
                      <span style={{ color: GOOD }}>{g}</span> → <span style={{ color: ABL }}>{m}</span>
                    </>
                  ) : (
                    m
                  )}
                </span>
              );
            })}
          </div>
        </div>
      ))}
      <div style={{ fontFamily: MONO, fontSize: 11, color: MUTED, marginTop: 4 }}>
        <span style={{ color: GOOD }}>{t.grpo}</span> → <span style={{ color: ABL }}>{t.mine}</span>
      </div>
    </div>
  );
}
