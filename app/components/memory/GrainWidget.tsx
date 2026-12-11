import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, MONO, MUTED } from "./landscape";

/**
 * Schematic of a weight write as carving shared clay (first order, one linear
 * layer, 2-D input features). A write made at state A moves the logit at any
 * state h by  n · η · <P x_h, P x_A>,  where P projects onto the directions
 * the update is allowed to use: all of them (full-rank), the top singular
 * direction of the frozen weight (LoRA with A from SVD, as in TMEM), or a
 * random direction (LoRA with random A).
 */

type ModeId = "full" | "svd" | "rand";

type V = [number, number];
const norm = (v: V): V => {
  const l = Math.hypot(v[0], v[1]);
  return [v[0] / l, v[1] / l];
};
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1];

const XA: V = [0.9, 0.35];
const XB: V = [0.8, 0.55];
const XC: V = [0.25, -0.7];
const GRAIN: Record<ModeId, V | null> = { full: null, svd: [1, 0], rand: norm([0.2, -1]) };
const ETA = 0.25;
/** Logit gap the lesson must close at A and B, and the near-tie margin at C. */
const GAP_A = 1.6;
const MARGIN_C = 0.35;

function kernel(mode: ModeId, x: V): number {
  const g = GRAIN[mode];
  if (!g) return dot(x, XA);
  return dot(g, x) * dot(g, XA);
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    aria: string;
    modes: Record<ModeId, string>;
    grain: Record<ModeId, string>;
    writes: string;
    moved: string;
    needs: string;
    margin: string;
    flipped: string;
    held: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 2 · carving along the grain",
    aria: "Which directions a write may use",
    modes: { full: "full-rank write", svd: "LoRA, A from SVD (TMEM)", rand: "LoRA, random A" },
    grain: { full: "", svd: "top singular direction of W₀ (A frozen here)", rand: "a random direction (A frozen here)" },
    writes: "writes n",
    moved: "logit moved",
    needs: "lesson needs",
    margin: "C's near-tie",
    flipped: "flipped",
    held: "holds",
    caption:
      "For reference only. One linear layer, two input features, first order. Each dot is a state; its colour is how far n identical writes made at A move the logit there (teal: in the lesson's direction, red: against it). A full-rank write moves every state in proportion to how much it overlaps A. With A frozen to the top singular direction, states are compared only along that grain, so C — unrelated to A in full feature space — looks like A and is dragged along. With a random A the lesson barely lands at A at all. In every mode the shift grows linearly with n; nothing caps it.",
  },
  zh: {
    figTitle: "图 2 · 顺着纹理雕刻",
    aria: "一次写入能用哪些方向",
    modes: { full: "满秩写入", svd: "LoRA，A 取自 SVD（TMEM）", rand: "LoRA，随机 A" },
    grain: { full: "", svd: "W₀ 的头号奇异方向（这里冻结成 A）", rand: "一个随机方向（这里冻结成 A）" },
    writes: "写入次数 n",
    moved: "logit 移动",
    needs: "教训需要",
    margin: "C 的近平局",
    flipped: "被翻",
    held: "没翻",
    caption:
      "仅供参考。一层线性层、两维输入特征、一阶近似。每个点是一个状态，颜色表示在 A 处做的 n 次相同写入把那里的 logit 推了多远（青色：顺着教训的方向；红色：反方向）。满秩写入按每个状态和 A 的重叠程度推动它。把 A 冻结成头号奇异方向后，状态之间只沿这条纹理比较，于是在完整特征空间里和 A 无关的 C 看起来像 A，被一起拖走。随机 A 则几乎没在 A 处留下教训。无论哪种，位移都随 n 线性增长，没有上限。",
  },
};

const W = 600;
const H = 286;
const PX = 20;
const PY = 14;
const PS = 240;
const toPx = (v: V): [number, number] => [PX + ((v[0] + 1.1) / 2.2) * PS, PY + ((1.1 - v[1]) / 2.2) * PS];

export function GrainWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [mode, setMode] = useState<ModeId>("svd");
  const [n, setN] = useState(8);

  const g = GRAIN[mode];
  const dots: { v: V; val: number }[] = [];
  const N = 15;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const v: V = [-1 + (2 * i) / (N - 1), -1 + (2 * j) / (N - 1)];
      dots.push({ v, val: n * ETA * kernel(mode, v) });
    }
  }
  const at = (x: V) => n * ETA * kernel(mode, x);
  const rows = [
    { id: "A", x: XA, val: at(XA), need: GAP_A, kind: "lesson" as const },
    { id: "B", x: XB, val: at(XB), need: GAP_A, kind: "lesson" as const },
    { id: "C", x: XC, val: at(XC), need: MARGIN_C, kind: "harm" as const },
  ];

  // bars on the right
  const bx0 = 330;
  const bx1 = W - 30;
  const bMax = 4.5;
  const bs = (bx1 - bx0) / bMax;

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label={t.aria}>
          {(Object.keys(GRAIN) as ModeId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={mode === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
            >
              {t.modes[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          <rect x={PX} y={PY} width={PS} height={PS} fill="none" stroke="#ececec" />
          {/* grain line */}
          {g && (() => {
            const [x1, y1] = toPx([-1.1 * g[0], -1.1 * g[1]]);
            const [x2, y2] = toPx([1.1 * g[0], 1.1 * g[1]]);
            return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={MUTED} strokeWidth={1} strokeDasharray="5 4" />;
          })()}
          {dots.map(({ v, val }, k) => {
            const [x, y] = toPx(v);
            const a = Math.min(1, Math.abs(val) / 2.2);
            return <circle key={k} cx={x} cy={y} r={2 + 4.5 * a} fill={val >= 0 ? GOOD : BAD} opacity={0.12 + 0.75 * a} />;
          })}
          {rows.map((r) => {
            const [x, y] = toPx(r.x);
            return (
              <g key={r.id} fontFamily={MONO}>
                <circle cx={x} cy={y} r={9} fill="#fff" stroke={INK} strokeWidth={1.4} />
                <text x={x} y={y + 3.5} textAnchor="middle" fontSize={10.5} fill={INK} fontWeight={600}>
                  {r.id}
                </text>
              </g>
            );
          })}
          {g && (
            <text x={PX + 4} y={PY + PS + 16} fill={MUTED} fontSize={9.5} fontFamily={MONO}>
              - - {t.grain[mode]}
            </text>
          )}

          {/* bars */}
          <text x={bx0} y={PY + 10} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.moved} (n = {n})
          </text>
          {rows.map((r, i) => {
            const y = PY + 50 + i * 66;
            const len = Math.min(bMax, Math.abs(r.val)) * bs;
            const crossed = Math.abs(r.val) >= r.need;
            const col = r.kind === "lesson" ? (crossed ? GOOD : MUTED) : crossed ? BAD : MUTED;
            return (
              <g key={r.id} fontFamily={MONO} fontSize={10.5}>
                <text x={bx0 - 18} y={y + 4} fill={INK} fontWeight={600}>
                  {r.id}
                </text>
                <line x1={bx0} x2={bx1} y1={y} y2={y} stroke="#eeeeee" strokeWidth={10} />
                <line x1={bx0} x2={bx0 + len} y1={y} y2={y} stroke={r.val >= 0 ? GOOD : BAD} strokeWidth={10} opacity={0.85} />
                <line x1={bx0 + r.need * bs} x2={bx0 + r.need * bs} y1={y - 11} y2={y + 11} stroke={INK} strokeWidth={1.2} strokeDasharray="2 2" />
                <text x={bx0 + r.need * bs + 4} y={y - 12} fill={MUTED} fontSize={9.5}>
                  {r.kind === "lesson" ? `${t.needs} ${r.need}` : `${t.margin} ${r.need}`}
                </text>
                <text x={bx0} y={y + 24} fill={col} fontSize={10}>
                  {(r.val >= 0 ? "+" : "−") + Math.abs(r.val).toFixed(2)} · {crossed ? t.flipped : t.held}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px 10px" }}>
          <span style={{ minWidth: 92 }}>
            {t.writes} = {n}
          </span>
          <input className="ttt-fig__range" type="range" min={0} max={24} step={1} value={n} aria-label={t.writes} onChange={(e) => setN(Number(e.target.value))} />
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
