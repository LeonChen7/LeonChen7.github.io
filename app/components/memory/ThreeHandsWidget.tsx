import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, Landscape, MONO, MUTED, argmax, type Well } from "./landscape";

type HandId = "none" | "note" | "weights" | "latent" | "steer";

interface Row {
  id: "A" | "B" | "C";
  wells: Well[];
  /** The token the lesson should select here, or null where it should change nothing. */
  want: string | null;
  /** How much this state shares with the state the lesson came from (0..1). */
  overlap: number;
}

// Illustrative logits, shaped like the three situations in the text.
const ROWS: Row[] = [
  {
    id: "A",
    want: "mkdir",
    overlap: 1,
    wells: [
      { token: "sudo", logit: 0 },
      { token: "mkdir", logit: -1.6 },
      { token: "su", logit: -3.0 },
      { token: "echo", logit: -4.5 },
    ],
  },
  {
    id: "B",
    want: "usermod",
    overlap: 0.8,
    wells: [
      { token: "sudo", logit: 0 },
      { token: "usermod", logit: -2.0 },
      { token: "su", logit: -2.8 },
      { token: "echo", logit: -5.0 },
    ],
  },
  {
    id: "C",
    want: null,
    overlap: 0.3,
    wells: [
      { token: "grep", logit: 0 },
      { token: "cat", logit: -0.35 },
      { token: "awk", logit: -2.5 },
      { token: "sudo", logit: -6.0 },
    ],
  },
];

const R = 2;

/**
 * How each hand moves the wells of one row after the lesson has been written
 * n times. Schematic: it encodes the qualitative behaviour described in the text.
 * A note acts in full the moment it exists (retrieval needs no training) but
 * is felt by every state it is retrieved into; the other hands need writes.
 */
function apply(hand: HandId, row: Row, n: number): Well[] {
  const lesson = (w: Well) => (w.token === "sudo" ? -1 : w.token === row.want ? 1 : 0);
  return row.wells.map((w) => {
    let dz = 0;
    if (hand === "note") {
      if (n >= 1) {
        // Retrieved in proportion to similarity; the sentence then conditions
        // every token of the state it lands in.
        if (row.want) dz += 1.6 * row.overlap * (lesson(w) > 0 ? 0.7 : lesson(w) < 0 ? -1 : 0);
        else if (w.token === "sudo") dz += 1.2;
        const jostle: Record<string, number> = { cat: 0.75, grep: -0.25, awk: 0.4, su: 0.5, echo: -0.3 };
        dz += jostle[w.token] ?? 0;
      }
    } else if (hand === "weights") {
      // Each gradient step moves every state that shares features with the one
      // it was taken on, in proportion to the overlap, and nothing caps it.
      dz += 0.45 * n * row.overlap * lesson(w);
      const clay: Record<string, number> = { cat: 1.1, grep: -0.4, awk: 0.6, su: -0.8, echo: 0.9 };
      dz += 0.12 * n * row.overlap * (clay[w.token] ?? 0);
    } else if (hand === "latent") {
      // A few learned vectors placed in the input. They transfer by similarity
      // like a weight update, but they enter through the input, so they jostle
      // unrelated states a little, less than a sentence does.
      const learned = 0.45 * n * row.overlap * lesson(w);
      dz += 3 * Math.tanh(learned / 3);
      const jostle: Record<string, number> = { cat: 0.35, grep: -0.1, awk: 0.2, su: 0.25, echo: -0.15 };
      if (n >= 1) dz += (0.5 + 0.05 * n) * (jostle[w.token] ?? 0);
    } else if (hand === "steer") {
      // The ideal, drawn as a yardstick: the lesson transfers by similarity, but no
      // token moves by more than R, so unrelated states keep their choices.
      let raw = 0.45 * n * row.overlap * lesson(w);
      const clay: Record<string, number> = { cat: 0.25, grep: -0.1, awk: 0.15, su: -0.2, echo: 0.2 };
      raw += 0.045 * n * row.overlap * (clay[w.token] ?? 0);
      dz += R * Math.tanh(raw / R);
    }
    return { token: w.token, logit: w.logit + dz };
  });
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    aria: string;
    hands: Record<HandId, string>;
    strength: string;
    rows: Record<Row["id"], string>;
    fixed: string;
    notFixed: string;
    same: string;
    changed: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 0 · one lesson, three hands, one yardstick",
    aria: "Where the lesson is written",
    hands: {
      none: "no memory",
      note: "retrieval (RAG)",
      weights: "weights (TMEM)",
      latent: "latent tokens (TIMA)",
      steer: "ideal (yardstick)",
    },
    strength: "times written",
    rows: {
      A: "A · task the lesson came from",
      B: "B · a similar new task",
      C: "C · an unrelated task",
    },
    fixed: "fixed",
    notFixed: "habit wins",
    same: "unchanged",
    changed: "rewritten",
    caption:
      "For reference only. Each row is the next-action landscape at one state; deeper wells are likelier tokens and the ball is the greedy choice. The dashed line is the backbone. The lesson \"you are root, drop sudo\" comes from A. A good memory moves the ball in A and B and leaves C alone. The slider counts how many times the lesson has been written: retrieval works in full from the first write, the other hands need several. The last hand is the ideal case.",
  },
  zh: {
    figTitle: "图 0 · 同一个教训，三只手和一把标尺",
    aria: "教训写在哪里",
    hands: {
      none: "没有记忆",
      note: "检索（RAG）",
      weights: "权重（TMEM）",
      latent: "latent token（TIMA）",
      steer: "理想（标尺）",
    },
    strength: "写入次数",
    rows: {
      A: "A · 教训来自的任务",
      B: "B · 相似的新任务",
      C: "C · 无关的任务",
    },
    fixed: "改对了",
    notFixed: "习惯仍占上风",
    same: "没变",
    changed: "被改写",
    caption:
      "仅供参考。每一行是某个状态下的「下一步动作地形」：坑越深，token 越可能，小球落在最深的坑里，也就是贪心解码的选择。虚线是骨干原本的地形。教训「你已经是 root，去掉 sudo」来自 A。好的记忆应该让 A 和 B 的小球换坑，而 C 保持不动。滑块是教训被写入的次数：检索从第一次写入起就完全生效，其他几只手要写好几次。最后一只手是理想情况。",
  },
};

export function ThreeHandsWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [hand, setHand] = useState<HandId>("note");
  const [s, setS] = useState(1);

  const W = 600;
  const rowH = 96;
  const H = ROWS.length * (rowH + 26) + 4;

  const results = ROWS.map((row) => {
    const now = apply(hand, row, hand === "none" ? 0 : s);
    const before = row.wells;
    const pickNow = now[argmax(now)].token;
    const pickBefore = before[argmax(before)].token;
    const ok = row.want ? pickNow === row.want : pickNow === pickBefore;
    return { row, now, before, pickNow, ok };
  });

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label={t.aria}>
          {(Object.keys(t.hands) as HandId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={hand === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={hand === id}
              onClick={() => setHand(id)}
            >
              {t.hands[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          {results.map(({ row, now, before, ok }, i) => {
            const y0 = 10 + i * (rowH + 26);
            const status = row.want ? (ok ? t.fixed : t.notFixed) : ok ? t.same : t.changed;
            return (
              <g key={row.id}>
                <text x={16} y={y0 + 4} fill={INK} fontSize={11} fontFamily={MONO}>
                  {t.rows[row.id]}
                </text>
                <text x={W - 16} y={y0 + 4} textAnchor="end" fill={ok ? GOOD : BAD} fontSize={11} fontFamily={MONO}>
                  {hand === "none" ? "" : status}
                </text>
                <Landscape
                  wells={now}
                  ghost={before}
                  x={70}
                  y={y0 + 8}
                  width={W - 140}
                  height={rowH}
                  depthRange={6.5}
                  highlight={row.want ?? undefined}
                  ballColor={hand === "none" ? INK : ok ? GOOD : BAD}
                />
                {i < results.length - 1 && <line x1={16} x2={W - 16} y1={y0 + rowH + 20} y2={y0 + rowH + 20} stroke="#f0f0f0" />}
              </g>
            );
          })}
        </svg>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px 10px" }}>
          <span className="muted" style={{ whiteSpace: "nowrap" }}>
            {lang === "en" ? "- - backbone" : "- - 骨干"}
          </span>
          <span>
            {t.strength} n = {s}
          </span>
          <input
            className="ttt-fig__range"
            type="range"
            min={0}
            max={10}
            step={1}
            value={s}
            aria-label={t.strength}
            onChange={(e) => setS(Number(e.target.value))}
          />
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
