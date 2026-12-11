import { useMemo, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, INK, MONO, MUTED } from "./landscape";

/**
 * Schematic of a gated delta-rule memory state (the update MemT-1.0 uses):
 *   M_i = (I − u_iᵀ u_i) D M_{i−1} + u_iᵀ v_i,   u_i = √β k_i,  D = γ I.
 * M has 4 key slots and 2 value channels: channel 0 is the lesson
 * ("drop sudo"), channel 1 is everything else. The lesson is written once;
 * later tokens decay the state, and tokens whose keys overlap the lesson's
 * key erase part of it before writing their own value.
 */

const DK = 4;
const T = 60;
const WRITE_AT = 4;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const unit = (v: number[]) => {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
};

const K_LESSON = unit([1, 0.5, 0, 0]);
const Q_B = unit([0.95, 0.45, 0.1, 0]);
const Q_C = unit([0, 0.05, 0.3, 1]);

interface Tok {
  k: number[];
  v: [number, number];
  kind: "lesson" | "collide" | "other";
}

function makeStream(): Tok[] {
  const rand = mulberry32(11);
  const toks: Tok[] = [];
  for (let i = 0; i < T; i++) {
    if (i === WRITE_AT) {
      toks.push({ k: K_LESSON, v: [1, 0], kind: "lesson" });
    } else if (i > WRITE_AT && i % 9 === 0) {
      // a token about the same situation, writing something else
      toks.push({ k: unit([0.55 + 0.2 * rand(), 0.8, 0.1 * rand(), 0]), v: [0, 1], kind: "collide" });
    } else {
      toks.push({ k: unit([0.08 * rand(), 0.08 * rand(), 0.4 + rand(), 0.4 + rand()]), v: [0, 1], kind: "other" });
    }
  }
  return toks;
}

const STREAM = makeStream();

function run(gamma: number, beta: number) {
  let M = Array.from({ length: DK }, () => [0, 0]);
  const states: number[][][] = [];
  const readB: number[] = [];
  const readC: number[] = [];
  for (const tok of STREAM) {
    const u = tok.k.map((x) => Math.sqrt(beta) * x);
    // D M
    const DM = M.map((row) => row.map((x) => gamma * x));
    // (I − uᵀu) DM
    const uDM = [0, 1].map((c) => u.reduce((s, ui, i) => s + ui * DM[i][c], 0));
    M = DM.map((row, i) => row.map((x, c) => x - u[i] * uDM[c] + u[i] * tok.v[c]));
    states.push(M.map((r) => [...r]));
    const read = (q: number[]) => q.reduce((s, qi, i) => s + qi * M[i][0], 0);
    readB.push(read(Q_B));
    readC.push(read(Q_C));
  }
  return { states, readB, readC };
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    retention: string;
    beta: string;
    t: string;
    slate: string;
    slots: string;
    lesson: string;
    other: string;
    readB: string;
    readC: string;
    write: string;
    collide: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 3 · a slate of fixed size",
    retention: "retention exp(λ)",
    beta: "write strength β",
    t: "token",
    slate: "state M here",
    slots: "key slots",
    lesson: "lesson",
    other: "other",
    readB: "read at B (similar query)",
    readC: "read at C (unrelated query)",
    write: "lesson written",
    collide: "same-key token",
    caption:
      "For reference only. A gated delta-rule state with four key slots. The lesson is written once (tick). Every later token first lets the whole slate fade by exp(λ), then wipes the part of it that lies along its own key, then writes its own value there. Reading with a query is an inner product with the keys, so B (similar to the lesson's key) reads the lesson back and C reads almost nothing. Tokens about the same situation (red ticks) overwrite the lesson in a step; unrelated tokens only let it evaporate. Drag across the chart to see the slate at that token.",
  },
  zh: {
    figTitle: "图 3 · 一块大小固定的白板",
    retention: "保留率 exp(λ)",
    beta: "写入强度 β",
    t: "token",
    slate: "此处的状态 M",
    slots: "键槽",
    lesson: "教训",
    other: "其他",
    readB: "在 B 处读（相似的 query）",
    readC: "在 C 处读（无关的 query）",
    write: "写入教训",
    collide: "同键 token",
    caption:
      "仅供参考。门控 delta 规则状态，四个键槽。教训只写一次（刻度线）。之后每个 token 先让整块白板按 exp(λ) 褪色，再擦掉沿它自己键方向的那一部分，然后把自己的值写进去。用 query 读就是和键做内积，所以 B（和教训的键相似）能读回教训，C 几乎读不到。关于同一情境的 token（红色刻度）一步就把教训覆盖掉一截；无关的 token 只会让它慢慢蒸发。在图上拖动可以看那个 token 处的白板。",
  },
};

const W = 600;
const H = 214;
const CX0 = 46;
const CX1 = 400;
const CY0 = 30;
const CY1 = 176;

export function SlateWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [gamma, setGamma] = useState(0.97);
  const [beta, setBeta] = useState(0.8);
  const [cur, setCur] = useState(22);
  const sim = useMemo(() => run(gamma, beta), [gamma, beta]);

  const xs = (i: number) => CX0 + ((CX1 - CX0) * i) / (T - 1);
  const ys = (v: number) => CY1 - (CY1 - CY0) * Math.max(-0.1, Math.min(1.05, v));
  const path = (arr: number[]) => arr.map((v, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(v).toFixed(1)}`).join(" ");

  const M = sim.states[cur];
  const gx = 452;
  const gy = 44;
  const cw = 54;
  const ch = 26;

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = e.currentTarget.ownerSVGElement!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    const i = Math.round(((p.x - CX0) / (CX1 - CX0)) * (T - 1));
    setCur(Math.max(0, Math.min(T - 1, i)));
  };

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
      </div>
      <div className="ttt-fig__stage">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto", touchAction: "none" }} role="img" aria-label={t.figTitle}>
          {/* axes */}
          <line x1={CX0} x2={CX1} y1={CY1} y2={CY1} stroke="#dddddd" />
          {[0, 0.5, 1].map((v) => (
            <g key={v} fontFamily={MONO} fontSize={9.5}>
              <line x1={CX0} x2={CX1} y1={ys(v)} y2={ys(v)} stroke="#f0f0f0" />
              <text x={CX0 - 6} y={ys(v) + 3} textAnchor="end" fill={MUTED}>
                {v}
              </text>
            </g>
          ))}
          {/* token ticks */}
          {STREAM.map((tok, i) =>
            tok.kind === "other" ? null : (
              <line key={i} x1={xs(i)} x2={xs(i)} y1={CY1} y2={CY1 + 8} stroke={tok.kind === "lesson" ? GOOD : BAD} strokeWidth={2} />
            ),
          )}
          <text x={CX0} y={CY1 + 22} fill={MUTED} fontSize={9.5} fontFamily={MONO}>
            <tspan fill={GOOD}>| {t.write}</tspan>
            <tspan dx={12} fill={BAD}>
              | {t.collide}
            </tspan>
          </text>
          <text x={CX1} y={CY1 + 22} textAnchor="end" fill={MUTED} fontSize={9.5} fontFamily={MONO}>
            {t.t} →
          </text>
          <path d={path(sim.readB)} fill="none" stroke={GOOD} strokeWidth={1.8} />
          <path d={path(sim.readC)} fill="none" stroke={MUTED} strokeWidth={1.4} strokeDasharray="4 3" />
          <text x={CX0 + 4} y={CY0 - 14} fill={GOOD} fontSize={10} fontFamily={MONO}>
            — {t.readB}
          </text>
          <text x={CX0 + 4} y={CY0 - 2} fill={MUTED} fontSize={10} fontFamily={MONO}>
            - - {t.readC}
          </text>
          {/* cursor */}
          <line x1={xs(cur)} x2={xs(cur)} y1={CY0} y2={CY1} stroke={INK} strokeWidth={1} opacity={0.5} />
          <circle cx={xs(cur)} cy={ys(sim.readB[cur])} r={3.5} fill={GOOD} />
          <rect x={CX0} y={CY0 - 6} width={CX1 - CX0} height={CY1 - CY0 + 16} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} style={{ cursor: "ew-resize" }} />

          {/* the slate */}
          <text x={gx} y={gy - 20} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.slate}
          </text>
          <text x={gx + cw / 2} y={gy - 6} textAnchor="middle" fill={GOOD} fontSize={9.5} fontFamily={MONO}>
            {t.lesson}
          </text>
          <text x={gx + cw * 1.5 + 4} y={gy - 6} textAnchor="middle" fill={MUTED} fontSize={9.5} fontFamily={MONO}>
            {t.other}
          </text>
          {M.map((row, i) =>
            row.map((v, c) => {
              const a = Math.min(1, Math.abs(v) / 0.8);
              return (
                <rect
                  key={`${i}-${c}`}
                  x={gx + c * (cw + 4)}
                  y={gy + i * (ch + 4)}
                  width={cw}
                  height={ch}
                  fill={c === 0 ? GOOD : "#8a8a8a"}
                  opacity={0.06 + 0.84 * a}
                  stroke="#e6e6e6"
                />
              );
            }),
          )}
          {Array.from({ length: DK }, (_, i) => (
            <text key={i} x={gx - 8} y={gy + i * (ch + 4) + ch / 2 + 3.5} textAnchor="end" fill={MUTED} fontSize={9.5} fontFamily={MONO}>
              k{i + 1}
            </text>
          ))}
          <text x={gx} y={gy + DK * (ch + 4) + 12} fill={MUTED} fontSize={9.5} fontFamily={MONO}>
            {t.t} {cur} · B = {sim.readB[cur].toFixed(2)}
          </text>
        </svg>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px" }}>
          <span style={{ minWidth: 150 }}>
            {t.retention} = {gamma.toFixed(3)}
          </span>
          <input className="ttt-fig__range" type="range" min={0.85} max={1} step={0.005} value={gamma} aria-label={t.retention} onChange={(e) => setGamma(Number(e.target.value))} />
        </div>
        <div className="ttt-fig__scrub" style={{ padding: "0 14px 10px" }}>
          <span style={{ minWidth: 150 }}>
            {t.beta} = {beta.toFixed(2)}
          </span>
          <input className="ttt-fig__range" type="range" min={0.1} max={1} step={0.05} value={beta} aria-label={t.beta} onChange={(e) => setBeta(Number(e.target.value))} />
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
