import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type PresetId = "habit" | "plan";

interface Candidate {
  token: string;
  /** Backbone log-probability (illustrative, normalised so the top token is 0). */
  logp: number;
}

const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const INK = "#111111";
const MUTED = "#737373";
const FAINT = "#dcdcdc";
const ACCENT = "#c9362b";

// Illustrative numbers only: shaped like the two cases in the text, not measured.
const PRESETS: Record<PresetId, { context: string; target: string; cands: Candidate[] }> = {
  habit: {
    context: "Act: bash\n```bash\n▮",
    target: "mkdir",
    cands: [
      { token: "sudo", logp: 0 },
      { token: "mkdir", logp: -2.6 },
      { token: "cp", logp: -4.1 },
      { token: "echo", logp: -5.6 },
      { token: "ls", logp: -7.0 },
    ],
  },
  plan: {
    context: "# ▮",
    target: " Check",
    cands: [
      { token: " Create", logp: 0 },
      { token: " Copy", logp: -3.2 },
      { token: " Ensure", logp: -4.6 },
      { token: " Remove", logp: -18.5 },
      { token: " Check", logp: -21.0 },
    ],
  },
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    aria: string;
    presets: Record<PresetId, string>;
    radius: string;
    axis: string;
    target: string;
    gap: string;
    reach: string;
    verdictYes: string;
    verdictNo: string;
    routeYes: string;
    routeNo: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 2 · what a bounded tilt can reach",
    aria: "Example decision",
    presets: { habit: "habit (drop a prefix)", plan: "plan change (needs a new fact)" },
    radius: "tilt radius r",
    axis: "log π (relative to the backbone's top choice)",
    target: "fix",
    gap: "gap Δ",
    reach: "max shift 2r",
    verdictYes: "reachable: the fix becomes top-1",
    verdictNo: "out of reach: the backbone still wins",
    routeYes: "route → weights (steerer)",
    routeNo: "route → context (a note)",
    caption:
      "Illustrative numbers. The steerer adds a tilt of at most r to any token's logit, so the best it can do for a fix is +r on the fix and −r on everything else: a relative shift of 2r. A fix becomes the greedy choice only if its gap to the backbone's top token is smaller than 2r. Hollow dots: backbone; filled: after the strongest allowed tilt.",
  },
  zh: {
    figTitle: "图 2 · 有界倾斜够得着什么",
    aria: "示例决策点",
    presets: { habit: "习惯（去掉一个前缀）", plan: "改计划（依赖新事实）" },
    radius: "倾斜半径 r",
    axis: "log π（相对骨干首选的差）",
    target: "修正",
    gap: "差距 Δ",
    reach: "最大位移 2r",
    verdictYes: "够得着：修正变成首选",
    verdictNo: "够不着：骨干仍然胜出",
    routeYes: "分流 → 权重（转向器）",
    routeNo: "分流 → 上下文（笔记）",
    caption:
      "示意数据。转向器对任一 token 的 logit 至多加减 r，所以对一个修正 token 最多能做到：它 +r，其余 −r，相对位移 2r。只有当修正 token 与骨干首选的差距小于 2r，它才会变成贪心解码的选择。空心点是骨干，实心点是允许范围内最强的倾斜之后。",
  },
};

const W = 600;
const ROW = 30;
const PAD = { left: 84, right: 22, top: 18, bottom: 34 };
const XMIN = -24;

export function BoundedTiltWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [preset, setPreset] = useState<PresetId>("habit");
  const [r, setR] = useState(2);
  const p = PRESETS[preset];

  const H = PAD.top + p.cands.length * ROW + PAD.bottom;
  const plotW = W - PAD.left - PAD.right;
  const x = (v: number) => PAD.left + ((Math.max(XMIN, v) - XMIN) / -XMIN) * plotW;

  // Strongest allowed push toward the fix: +r on the fix, −r on everything else.
  const tilted = p.cands.map((c) => ({ ...c, after: c.logp + (c.token === p.target ? r : -r) }));
  const top = Math.max(...tilted.map((c) => c.after));
  // Renormalise so the new top sits at 0.
  const shown = tilted.map((c) => ({ ...c, after: c.after - top }));
  const fix = p.cands.find((c) => c.token === p.target)!;
  const gap = -fix.logp;
  const reachable = gap < 2 * r;

  const ticks = [-24, -20, -16, -12, -8, -4, 0];

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label={t.aria}>
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={preset === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={preset === id}
              onClick={() => setPreset(id)}
            >
              {t.presets[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={x(v)} y1={PAD.top - 6} x2={x(v)} y2={H - PAD.bottom + 4} stroke="#f0f0f0" />
              <text x={x(v)} y={H - PAD.bottom + 18} textAnchor="middle" fill={MUTED} fontSize={10} fontFamily={MONO}>
                {v}
              </text>
            </g>
          ))}
          <text x={PAD.left + plotW / 2} y={H - 4} textAnchor="middle" fill={MUTED} fontSize={10} fontFamily={MONO}>
            {t.axis}
          </text>
          {/* reach band: a token inside it can be pushed to the top */}
          <rect x={x(-2 * r)} y={PAD.top - 6} width={x(0) - x(-2 * r)} height={p.cands.length * ROW + 4} fill="#f6f6f6" />
          <line x1={x(-2 * r)} y1={PAD.top - 6} x2={x(-2 * r)} y2={PAD.top + p.cands.length * ROW - 2} stroke={MUTED} strokeDasharray="3 3" />
          <text x={x(-2 * r) - 4} y={PAD.top + 4} textAnchor="end" fill={MUTED} fontSize={10} fontFamily={MONO}>
            −2r
          </text>

          {shown.map((c, i) => {
            const y = PAD.top + i * ROW + ROW / 2;
            const isFix = c.token === p.target;
            const color = isFix ? ACCENT : INK;
            return (
              <g key={c.token}>
                <text x={PAD.left - 10} y={y + 4} textAnchor="end" fill={isFix ? ACCENT : INK} fontSize={11.5} fontFamily={MONO}>
                  {JSON.stringify(c.token)}
                </text>
                <line x1={x(c.logp)} y1={y} x2={x(c.after)} y2={y} stroke={isFix ? ACCENT : FAINT} strokeWidth={1.4} />
                <circle cx={x(c.logp)} cy={y} r={4.5} fill="#ffffff" stroke={MUTED} strokeWidth={1.2} />
                <circle cx={x(c.after)} cy={y} r={4.5} fill={color} />
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__scrub">
          <span>
            {t.radius} = {r.toFixed(1)}
          </span>
          <input
            className="ttt-fig__range"
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={r}
            aria-label={t.radius}
            onChange={(e) => setR(Number(e.target.value))}
          />
        </div>
        <div className="ttt-fig__readout">
          <span>
            {t.target}: <b>{JSON.stringify(p.target)}</b>
          </span>
          <span>
            {t.gap} = {gap.toFixed(1)}
          </span>
          <span>
            {t.reach} = {(2 * r).toFixed(1)}
          </span>
          <span style={{ color: reachable ? INK : ACCENT }}>
            <b>{reachable ? t.verdictYes : t.verdictNo}</b>
          </span>
          <span>{reachable ? t.routeYes : t.routeNo}</span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
