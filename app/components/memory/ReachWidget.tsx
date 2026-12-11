import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, Landscape, MONO, MUTED, argmax, type Well } from "./landscape";

type PresetId = "habit" | "plan";

// Illustrative logits; the fix's depth is set by the Δ slider.
const PRESETS: Record<PresetId, { tokens: string[]; base: number[]; fix: number; gap: number }> = {
  habit: { tokens: ["sudo", "mkdir", "cp", "echo"], base: [0, -2.6, -4.1, -5.6], fix: 1, gap: 2.6 },
  plan: { tokens: [" Create", " Copy", " Ensure", " Check"], base: [0, -3.2, -4.6, -21], fix: 3, gap: 21 },
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    aria: string;
    presets: Record<PresetId, string>;
    radius: string;
    gap: string;
    backbone: string;
    memory: string;
    yes: string;
    no: string;
    routeYes: string;
    routeNo: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 5 · a finger with limited reach",
    aria: "Example decision",
    presets: { habit: "habit: drop a prefix", plan: "plan change: needs a new fact" },
    radius: "reach r",
    gap: "gap Δ of the fix",
    backbone: "backbone",
    memory: "strongest allowed press",
    yes: "the fix wins (Δ < 2r)",
    no: "out of reach (Δ ≥ 2r)",
    routeYes: "→ within a bounded tilt's reach",
    routeNo: "→ keep it as a note",
    caption:
      "For reference only. The steerer can press any well down by at most r and lift any other by at most r, so the best it can do for a fix is to close a gap of 2r. A habit (drop sudo) sits a short step below the backbone's choice; a plan change (check first) sits far above it, because the backbone never had the fact that would make it likely.",
  },
  zh: {
    figTitle: "图 5 · 一根够不远的手指",
    aria: "示例决策点",
    presets: { habit: "习惯：去掉一个前缀", plan: "改计划：依赖新事实" },
    radius: "力度 r",
    gap: "修正的差距 Δ",
    backbone: "骨干",
    memory: "允许范围内最用力地按",
    yes: "修正胜出（Δ < 2r）",
    no: "够不着（Δ ≥ 2r）",
    routeYes: "→ 有界倾斜够得着",
    routeNo: "→ 留成一条笔记",
    caption:
      "仅供参考。转向器最多能把任一个坑往下按 r、把其他坑往上抬 r，所以它最多能替一个修正补上 2r 的差距。「习惯」（去掉 sudo）就在骨干首选旁边一小步；「改计划」（先检查）离得很远，因为骨干从来没有让它变得可能的那个事实。",
  },
};

export function ReachWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [preset, setPreset] = useState<PresetId>("habit");
  const [r, setR] = useState(2);
  const [gap, setGap] = useState(PRESETS.habit.gap);
  const p = PRESETS[preset];

  const choose = (id: PresetId) => {
    setPreset(id);
    setGap(PRESETS[id].gap);
  };

  const base: Well[] = p.tokens.map((token, i) => ({ token, logit: i === p.fix ? -gap : p.base[i] }));
  const pressed: Well[] = base.map((w, i) => ({ token: w.token, logit: w.logit + (i === p.fix ? r : -r) }));
  const wins = argmax(pressed) === p.fix;
  const fixToken = p.tokens[p.fix];

  const W = 600;
  const H = 250;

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
              onClick={() => choose(id)}
            >
              {t.presets[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          <text x={16} y={22} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.backbone}
          </text>
          <Landscape wells={base} x={40} y={14} width={250} height={110} depthRange={9} highlight={fixToken} />
          <text x={318} y={22} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.memory}
          </text>
          <Landscape
            wells={pressed}
            ghost={base}
            x={330}
            y={14}
            width={250}
            height={110}
            depthRange={9}
            highlight={fixToken}
            ballColor={wins ? GOOD : BAD}
            arrows={Object.fromEntries(p.tokens.map((tok, i) => [tok, i === p.fix ? 1 : -1]))}
          />

          {/* the gap ruler: distance the fix must close vs. the reach 2r */}
          {(() => {
            const x0 = 60;
            const x1 = W - 40;
            const scale = (x1 - x0) / 24;
            const y = 182;
            return (
              <g fontFamily={MONO} fontSize={10.5}>
                <line x1={x0} x2={x1} y1={y} y2={y} stroke="#e5e5e5" strokeWidth={8} strokeLinecap="round" />
                <line x1={x0} x2={x0 + Math.min(24, 2 * r) * scale} y1={y} y2={y} stroke={GOOD} strokeWidth={8} strokeLinecap="round" opacity={0.85} />
                <line
                  x1={x0 + Math.min(24, gap) * scale}
                  x2={x0 + Math.min(24, gap) * scale}
                  y1={y - 14}
                  y2={y + 14}
                  stroke={wins ? INK : BAD}
                  strokeWidth={2}
                />
                <text x={x0 + Math.min(24, gap) * scale} y={y - 20} textAnchor="middle" fill={wins ? INK : BAD}>
                  Δ = {gap.toFixed(1)}
                </text>
                <text x={x0 + Math.min(24, 2 * r) * scale} y={y + 28} textAnchor="middle" fill={GOOD}>
                  2r = {(2 * r).toFixed(1)}
                </text>
                {[0, 4, 8, 12, 16, 20, 24].map((v) => (
                  <text key={v} x={x0 + v * scale} y={y + 44} textAnchor="middle" fill={MUTED} fontSize={9.5}>
                    {v}
                  </text>
                ))}
                <text x={x1} y={y + 60} textAnchor="end" fill={MUTED} fontSize={9.5}>
                  {lang === "en" ? "gap to the top well (logits)" : "离最深的坑有多远（logit）"}
                </text>
              </g>
            );
          })()}
        </svg>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px" }}>
          <span style={{ minWidth: 92 }}>
            {t.radius} = {r.toFixed(1)}
          </span>
          <input className="ttt-fig__range" type="range" min={0} max={12} step={0.25} value={r} aria-label={t.radius} onChange={(e) => setR(Number(e.target.value))} />
        </div>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px 10px" }}>
          <span style={{ minWidth: 92 }}>
            {t.gap} = {gap.toFixed(1)}
          </span>
          <input className="ttt-fig__range" type="range" min={0} max={24} step={0.1} value={gap} aria-label={t.gap} onChange={(e) => setGap(Number(e.target.value))} />
        </div>
        <div className="ttt-fig__readout">
          <span style={{ color: wins ? GOOD : BAD }}>
            <b>{wins ? t.yes : t.no}</b>
          </span>
          <span>{wins ? t.routeYes : t.routeNo}</span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
