import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

interface Position {
  token: string;
  /** Logit margin of the greedy token over the runner-up. */
  margin: number;
  runnerUp: string;
  /** Off-target tilt picked up per write at this position (illustrative). */
  drift: number;
}

const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const ACCENT = "#c9362b";

// Illustrative: a greedy first line with a few near-ties, and a small,
// unrelated tilt that each write leaves behind at every position.
const LINE: Position[] = [
  { token: "#", margin: 5.5, runnerUp: "mkdir", drift: 0.01 },
  { token: " Create", margin: 0.35, runnerUp: " Ensure", drift: 0.012 },
  { token: " the", margin: 1.8, runnerUp: " a", drift: 0.02 },
  { token: " backup", margin: 3.5, runnerUp: " target", drift: 0.006 },
  { token: " directory", margin: 0.9, runnerUp: " folder", drift: 0.015 },
  { token: " and", margin: 2.6, runnerUp: ",", drift: 0.004 },
  { token: " copy", margin: 1.2, runnerUp: " move", drift: 0.01 },
  { token: " the", margin: 4.0, runnerUp: " all", drift: 0.003 },
  { token: " logs", margin: 0.6, runnerUp: " files", drift: 0.018 },
];

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    writes: string;
    radius: string;
    original: string;
    now: string;
    elided: string;
    maxTilt: string;
    nearTies: string;
    same: string;
    diverged: (k: number) => string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 3 · bounded per token, not per trajectory",
    writes: "writes so far",
    radius: "r",
    original: "backbone",
    now: "with memory",
    elided: "… a different continuation",
    maxTilt: "max tilt on this line",
    nearTies: "near-ties crossed",
    same: "same line",
    diverged: (k) => `diverges at token ${k}`,
    caption:
      "Illustrative. Each write leaves a tiny tilt on tokens that have nothing to do with its lesson. Every tilt stays below r, yet once it exceeds the margin of a near-tie, greedy decoding takes the runner-up and the rest of the trajectory is conditioned on a different prefix. A cap on each token's change does not cap how far the episode moves.",
  },
  zh: {
    figTitle: "图 3 · 每个 token 有界，不等于整条轨迹有界",
    writes: "已写入次数",
    radius: "r",
    original: "骨干",
    now: "加了记忆",
    elided: "…… 另一条续写",
    maxTilt: "这一行上的最大倾斜",
    nearTies: "被越过的近平局",
    same: "输出相同",
    diverged: (k) => `在第 ${k} 个 token 分叉`,
    caption:
      "示意数据。每次写入都会在和它的教训毫无关系的 token 上留下一点点倾斜。每个倾斜都小于 r，但只要它超过某个近平局位置的差距，贪心解码就会选第二名，之后整条轨迹都基于不同的前缀生成。限制每个 token 的改动，不等于限制整个回合的偏移。",
  },
};

export function CascadeWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [n, setN] = useState(10);
  const [r, setR] = useState(4);

  const tilts = LINE.map((p) => Math.min(r, p.drift * n));
  const crossed = LINE.map((p, i) => tilts[i] > p.margin);
  const first = crossed.indexOf(true);
  const maxTilt = Math.max(...tilts);

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
      </div>
      <div className="ttt-fig__stage">
        <div className="ttt-sim" style={{ gap: 10 }}>
          <div>
            <div style={{ color: "#737373", marginBottom: 4 }}>{t.original}</div>
            <div style={{ fontFamily: MONO, whiteSpace: "pre-wrap" }}>
              {LINE.map((p, i) => (
                <span
                  key={i}
                  title={`margin ${p.margin.toFixed(2)} over ${JSON.stringify(p.runnerUp)}`}
                  style={{ borderBottom: p.margin < 1 ? "1px dotted #bdbdbd" : undefined }}
                >
                  {p.token}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div style={{ color: "#737373", marginBottom: 4 }}>{t.now}</div>
            <div style={{ fontFamily: MONO, whiteSpace: "pre-wrap" }}>
              {first === -1
                ? LINE.map((p, i) => <span key={i}>{p.token}</span>)
                : (
                  <>
                    {LINE.slice(0, first).map((p, i) => (
                      <span key={i}>{p.token}</span>
                    ))}
                    <span style={{ color: ACCENT, textDecoration: "underline", textUnderlineOffset: 3 }}>
                      {LINE[first].runnerUp}
                    </span>
                    <span style={{ color: "#a3a3a3", fontStyle: "italic" }}> {t.elided}</span>
                  </>
                )}
            </div>
          </div>
          <svg viewBox="0 0 600 70" style={{ display: "block", width: "100%", height: "auto" }} aria-hidden="true">
            {LINE.map((p, i) => {
              const cx = 30 + i * 66;
              const scale = 10;
              const mh = Math.min(52, p.margin * scale);
              const th = Math.min(52, tilts[i] * scale);
              return (
                <g key={i}>
                  <rect x={cx - 9} y={60 - mh} width={8} height={mh} fill="#e5e5e5" />
                  <rect x={cx + 1} y={60 - th} width={8} height={th} fill={crossed[i] ? ACCENT : "#111111"} />
                  <text x={cx} y={69} textAnchor="middle" fontSize={8} fill="#737373" fontFamily={MONO}>
                    {p.token.trim() || "·"}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="ttt-fig__scrub">
          <span>
            {t.writes} = {n}
          </span>
          <input
            className="ttt-fig__range"
            type="range"
            min={0}
            max={80}
            step={1}
            value={n}
            aria-label={t.writes}
            onChange={(e) => setN(Number(e.target.value))}
          />
          <span>
            {t.radius} = {r}
          </span>
          <input
            className="ttt-fig__range"
            style={{ maxWidth: 120 }}
            type="range"
            min={1}
            max={8}
            step={1}
            value={r}
            aria-label={t.radius}
            onChange={(e) => setR(Number(e.target.value))}
          />
        </div>
        <div className="ttt-fig__readout">
          <span>
            {t.maxTilt} = {maxTilt.toFixed(2)} ≤ r
          </span>
          <span>
            {t.nearTies}: {crossed.filter(Boolean).length}
          </span>
          <span style={{ color: first === -1 ? "#111111" : ACCENT }}>
            <b>{first === -1 ? t.same : t.diverged(first + 1)}</b>
          </span>
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
