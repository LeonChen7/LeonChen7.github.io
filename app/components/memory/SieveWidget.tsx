import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, MONO, MUTED } from "./landscape";

interface Correction {
  en: string;
  zh: string;
  /** Gap Δ between the fix's decisive token and the backbone's top choice (illustrative). */
  gap: number;
}

// Illustrative corrections of the two kinds discussed in the text.
const CORRECTIONS: Correction[] = [
  { en: "mkdir -p", zh: "mkdir -p", gap: 1.4 },
  { en: "no quotes on entity", zh: "实体名不加引号", gap: 1.8 },
  { en: "LIMIT 1", zh: "LIMIT 1", gap: 2.2 },
  { en: "drop sudo", zh: "去掉 sudo", gap: 2.6 },
  { en: "quote the path", zh: "给路径加引号", gap: 3.1 },
  { en: "HAVING, not WHERE", zh: "用 HAVING 不用 WHERE", gap: 4.5 },
  { en: "relations before neighbors", zh: "先查关系再查邻居", gap: 5.6 },
  { en: "use a derived table", zh: "改用派生表", gap: 9.5 },
  { en: "right column name", zh: "改成正确的列名", gap: 12 },
  { en: "read the schema first", zh: "先读表结构", gap: 15 },
  { en: "check the dir exists", zh: "先检查目录是否存在", gap: 21 },
  { en: "user exists → skip", zh: "用户已存在就跳过", gap: 23 },
  { en: "remove old links first", zh: "先删掉旧链接", gap: 29 },
];

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    radius: string;
    mesh: string;
    weights: string;
    notes: string;
    caption: string;
    coarse: string;
    fine: string;
    ok: string;
  }
> = {
  en: {
    figTitle: "fig 8 · a sieve at write time",
    radius: "r (holes are 2r wide)",
    mesh: "mesh",
    weights: "fell through → steerer weights",
    notes: "stayed on top → notes in context",
    caption:
      "For reference only. Each ball is a correction the agent recorded, its size the gap Δ between the fix and what the backbone would have done. The gap is known when the correction is written, so the sieve needs no hindsight: small gaps (habits) fall through into the bounded steerer, large ones (plans that depend on a new fact) stay on top and are kept as text. Hover a ball for its lesson.",
    coarse: "too coarse: plan changes fall through and must be pushed hard, and the push spills (fig 7)",
    fine: "too fine: even easy habits are sent to the prompt",
    ok: "habits go to weights, facts stay in text",
  },
  zh: {
    figTitle: "图 8 · 写入时的一道筛子",
    radius: "r（孔宽 2r）",
    mesh: "筛网",
    weights: "漏下去 → 转向器权重",
    notes: "留在上面 → 上下文笔记",
    caption:
      "仅供参考。每个球是智能体记下的一条修正，大小是修正和骨干原本做法之间的差距 Δ。这个差距在写入那一刻就知道，所以筛子不需要事后诸葛亮：差距小的（习惯）漏进有界转向器，差距大的（依赖新事实的改计划）留在上面，以文本保存。把鼠标放在球上可以看到它对应的教训。",
    coarse: "太粗：改计划也漏下去了，每一条都得用力推很远，推力会外溢（图 7）",
    fine: "太细：连容易的习惯都被送进了 prompt",
    ok: "习惯进权重，事实留在文本里",
  },
};

const W = 600;
const H = 172;
const MESH_Y = 58;
const TRAY_Y = 140;
const diameter = (gap: number) => Math.min(40, 7 + gap * 1.15);

export function SieveWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [r, setR] = useState(3);
  const [hover, setHover] = useState<string | null>(null);
  const hole = diameter(2 * r);

  const passed = CORRECTIONS.filter((c) => c.gap < 2 * r);
  const kept = CORRECTIONS.filter((c) => c.gap >= 2 * r);

  const layout = (list: Correction[], c: Correction, baseY: number) => {
    let x = 30;
    for (const other of list) {
      const d = diameter(other.gap);
      if (other === c) return { x: x + d / 2, y: baseY - d / 2 - 1 };
      x += d + 10;
    }
    return { x, y: baseY };
  };

  const verdict = 2 * r > 14 ? t.coarse : 2 * r < 2.5 ? t.fine : t.ok;

  const bars: number[] = [];
  for (let x = 24; x < W - 24; x += hole + 9) bars.push(x);

  const name = (c: Correction) => (lang === "en" ? c.en : c.zh);
  const hovered = CORRECTIONS.find((c) => c.en === hover);

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span>{hovered ? `${name(hovered)} · Δ = ${hovered.gap}` : ""}</span>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {bars.map((x) => (
            <rect key={x} x={x} y={MESH_Y} width={9} height={5} rx={1} fill={INK} />
          ))}
          <text x={W - 24} y={MESH_Y + 20} textAnchor="end" fill={MUTED} fontSize={10} fontFamily={MONO}>
            {t.mesh} · 2r = {(2 * r).toFixed(1)}
          </text>
          <line x1={24} x2={W - 24} y1={TRAY_Y} y2={TRAY_Y} stroke={GOOD} strokeWidth={2} />
          <text x={W - 24} y={TRAY_Y + 18} textAnchor="end" fill={GOOD} fontSize={10} fontFamily={MONO}>
            {lang === "en" ? "steerer" : "转向器"}
          </text>
          {CORRECTIONS.map((c) => {
            const d = diameter(c.gap);
            const through = c.gap < 2 * r;
            const p = through ? layout(passed, c, TRAY_Y) : layout(kept, c, MESH_Y);
            return (
              <g
                key={c.en}
                onPointerEnter={() => setHover(c.en)}
                onPointerLeave={() => setHover(null)}
                style={{ transform: `translate(${p.x}px, ${p.y}px)`, transition: "transform 0.7s cubic-bezier(.3,1.25,.5,1)", cursor: "default" }}
              >
                <title>{`${name(c)} · Δ = ${c.gap}`}</title>
                <circle
                  r={d / 2}
                  fill={through ? GOOD : "#ffffff"}
                  fillOpacity={through ? 0.85 : 1}
                  stroke={through ? GOOD : BAD}
                  strokeWidth={hover === c.en ? 2.4 : 1.4}
                />
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px 10px" }}>
          <span style={{ minWidth: 150 }}>
            {t.radius} = {r.toFixed(1)}
          </span>
          <input className="ttt-fig__range" type="range" min={0.5} max={10} step={0.25} value={r} aria-label={t.radius} onChange={(e) => setR(Number(e.target.value))} />
        </div>
        <div className="ttt-fig__readout" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
          <span style={{ color: BAD }}>
            {t.notes} ({kept.length}): <span className="ink">{kept.map(name).join(" · ") || "—"}</span>
          </span>
          <span style={{ color: GOOD }}>
            {t.weights} ({passed.length}): <span className="ink">{passed.map(name).join(" · ") || "—"}</span>
          </span>
          <span style={{ color: verdict === t.ok ? GOOD : BAD }}>
            <b>{verdict}</b>
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
