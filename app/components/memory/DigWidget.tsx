import { useRef, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, FAINT, GOOD, INK, Landscape, MONO, MUTED, argmax, type Well } from "./landscape";

/**
 * Schematic of what an internalization step digs, at one decisive state.
 *
 * TIMA: the target is the agent's own action, weighted by
 *   S = exp(E0 − E)·1[E < E0]. The log-likelihood gradient on the logits is
 *   onehot(target) − π, so a step deepens the well the ball is already in,
 *   and only when the agent was sure.
 *
 * Harness-S: each click is one training task.
 *   1. K rollouts under the base harness H0. Success = the decisive token is
 *      the fix. If any succeed, GRPO on that group under H0:
 *        A_i = (R_i − mean R) / std R,  Δz += lr · A_i · (onehot(y_i) − π_H0) / K.
 *      All succeed or all fail → std = 0 → no signal.
 *   2. Only if all K fail: one fresh attempt under each of K sibling
 *      harnesses. Sibling k sees logits z + s_k (its rules shift the floor).
 *      GRPO on that rescue group, computed in each sibling's own context.
 *   3. The rescue update is dug in the sibling contexts; what reaches H0 is
 *      κ times it, where κ stands for how much the two contexts share.
 * Evaluation is always under H0.
 */

type ScenarioId = "right" | "wrong" | "unsure";
type SourceId = "tima" | "hs";

const TOKENS = ["sudo", "mkdir", "su", "echo"];
const FIX = 1; // mkdir is the decisive token of the fix
const SCENARIOS: Record<ScenarioId, number[]> = {
  right: [-2.5, 0, -4, -5],
  wrong: [0, -4, -2.5, -5],
  unsure: [0, -0.3, -1.0, -1.5],
};
const E0 = 0.9;
const LR_TIMA = 1.5;
const LR_HS = 2.0;
const K = 4;
const SEED = 1;

/** Sibling harnesses: each targets a failure cause and shifts the floor its own way. */
const SIBLINGS: { id: string; shift: number[]; en: string; zh: string }[] = [
  { id: "H₁", shift: [-3, 3.5, -1, 0], en: "whoami first", zh: "先查身份" },
  { id: "H₂", shift: [0, 1, 1, 0], en: "retry", zh: "报错重试" },
  { id: "H₃", shift: [-1, 2.5, 0, 0], en: "tool docs", zh: "工具文档" },
  { id: "H₄", shift: [0, 0, 0, 1], en: "long context", zh: "加长上下文" },
];

const softmax = (z: number[]) => {
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
};
const entropy = (p: number[]) => -p.reduce((s, x) => s + (x > 0 ? x * Math.log(x) : 0), 0);
const add = (a: number[], b: number[], k = 1) => a.map((x, i) => x + k * b[i]);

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
const sample = (p: number[], rnd: () => number) => {
  const u = rnd();
  let c = 0;
  for (let i = 0; i < p.length; i++) {
    c += p[i];
    if (u < c) return i;
  }
  return p.length - 1;
};

/** GRPO on one group: binary reward, group-normalized advantage, gradient on each rollout's own context. */
function grpo(contexts: number[][], ys: number[]) {
  const R: number[] = ys.map((y) => (y === FIX ? 1 : 0));
  const mu = R.reduce((a, b) => a + b, 0) / R.length;
  const sd = Math.sqrt(R.reduce((a, r) => a + (r - mu) ** 2, 0) / R.length);
  const A = sd > 0 ? R.map((r) => (r - mu) / sd) : R.map(() => 0);
  const delta = [0, 0, 0, 0];
  contexts.forEach((c, k) => {
    const p = softmax(c);
    for (let i = 0; i < delta.length; i++) delta[i] += (LR_HS * A[k] * ((i === ys[k] ? 1 : 0) - p[i])) / ys.length;
  });
  return { delta, A };
}

interface TaskLog {
  h0: number[];
  outcome: "allPass" | "mixed" | "rescued" | "rescueFailed";
  rescue?: { ys: number[]; A: number[]; ctx: number[][] };
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    scen: Record<ScenarioId, string>;
    src: Record<SourceId, string>;
    step: Record<SourceId, string>;
    reset: string;
    before: Record<SourceId, string>;
    after: Record<SourceId, string>;
    target: string;
    weight: string;
    entropy: string;
    skipped: string;
    kappa: string;
    allFail: string;
    tasks: string;
    h0Row: string;
    rescueRow: string;
    outcome: Record<TaskLog["outcome"], string>;
    idle: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 4 · what an internalization step digs",
    scen: { right: "confident, right", wrong: "confident, wrong", unsure: "unsure" },
    src: { tima: "own action (TIMA)", hs: "sibling-harness rescue (Harness-S)" },
    step: { tima: "update ×1", hs: "one task ×1" },
    reset: "reset",
    before: { tima: "before", hs: "H₀ · before training" },
    after: { tima: "after updates", hs: "H₀ · now" },
    target: "target",
    weight: "weight",
    entropy: "entropy E",
    skipped: "skipped: E ≥ E₀",
    kappa: "context overlap κ",
    allFail: `P(all n = ${K} fail under H₀)`,
    tasks: "tasks",
    h0Row: `H₀ × ${K}:`,
    rescueRow: "rescue: one fresh attempt under each sibling harness",
    outcome: {
      allPass: "all succeed → no difference within the group, no update",
      mixed: "some succeed → GRPO under H₀, no rescue",
      rescued: "all fail → no signal under H₀ → rescue",
      rescueFailed: "all fail → rescue, but the rescue fails too: no signal",
    },
    idle: "click “one task” to run a training task",
    caption:
      "For reference only; one decisive state shown. TIMA's target is the agent's own action, so a step deepens the well the ball is already in, and only when the agent was sure: it sharpens a choice but cannot reverse one — try “confident, wrong”. Harness-S first runs n attempts under the base harness H₀. If some succeed, GRPO updates under H₀: successful tokens are dug, failed ones lifted. If all succeed or all fail, the group has no spread and GRPO gets no signal; only when all fail does it rerun from scratch under sibling harnesses, whose rules reshape the floor (lower panels; dashed: H₀). The rescue is dug in those sibling contexts, and only κ of it reaches H₀, where the model is evaluated: at κ = 0 the confident mistake never moves. Once H₀ succeeds now and then, ordinary GRPO takes over.",
  },
  zh: {
    figTitle: "图 4 · 一步内化往哪里挖",
    scen: { right: "有把握，且对", wrong: "有把握，但错", unsure: "没把握" },
    src: { tima: "自己的动作（TIMA）", hs: "兄弟 harness 救援（Harness-S）" },
    step: { tima: "更新 ×1", hs: "做一题 ×1" },
    reset: "重置",
    before: { tima: "更新前", hs: "H₀ · 训练前" },
    after: { tima: "更新后", hs: "H₀ · 现在" },
    target: "目标",
    weight: "权重",
    entropy: "熵 E",
    skipped: "跳过：E ≥ E₀",
    kappa: "上下文重叠 κ",
    allFail: `P(H₀ 下 n = ${K} 次全失败)`,
    tasks: "已做",
    h0Row: `H₀ × ${K}：`,
    rescueRow: "救援：在每个兄弟 harness 下从头各试一次",
    outcome: {
      allPass: "全部成功 → 组内没有差别，不更新",
      mixed: "有成功有失败 → 在 H₀ 下做 GRPO，不救援",
      rescued: "全部失败 → H₀ 下拿不到信号 → 救援",
      rescueFailed: "全部失败 → 救援，但救援也全失败：没有信号",
    },
    idle: "点「做一题」跑一道训练题",
    caption:
      "仅供参考，画的是单个起决定作用的状态。TIMA 的目标是智能体自己的动作，所以一步只会把小球已经待着的坑挖深，而且只在它有把握时：它能让选择更尖锐，翻不过来——试试「有把握，但错」。Harness-S 先在基础 harness H₀ 下试 n 次：有成功有失败，就在 H₀ 下做 GRPO，成功的 token 挖深、失败的抬高；全成功或全失败时组内没有差别，GRPO 拿不到信号。只有全失败时，才换几个兄弟 harness 从头再跑，它们的规则各自改了地面（下方四块，虚线是 H₀）。救援的坑挖在兄弟 harness 的上下文里，带回 H₀ 只剩 κ 倍，而评测只在 H₀ 下进行：κ = 0 时，有把握的错误永远不动。等 H₀ 偶尔能成功了，普通的 GRPO 就接手。",
  },
};

export function DigWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [scen, setScen] = useState<ScenarioId>("wrong");
  const [src, setSrc] = useState<SourceId>("tima");
  const [z, setZ] = useState<number[]>(SCENARIOS.wrong);
  const [kappa, setKappa] = useState(0.6);
  const [log, setLog] = useState<TaskLog | null>(null);
  const [tasks, setTasks] = useState(0);
  const rnd = useRef(mulberry32(SEED));

  const base = SCENARIOS[scen];
  const p0 = softmax(base);
  const own = argmax(base.map((logit, i) => ({ token: TOKENS[i], logit })));
  const target = src === "tima" ? own : FIX;
  const E = entropy(softmax(z));
  const E_base = entropy(p0);
  // TIMA's weight is set by the entropy of the action when it was taken.
  const weight = E_base < E0 ? Math.exp(E0 - E_base) : 0;

  const resetTo = (s: ScenarioId) => {
    setZ(SCENARIOS[s]);
    setLog(null);
    setTasks(0);
    rnd.current = mulberry32(SEED);
  };
  const choose = (s: ScenarioId) => {
    setScen(s);
    resetTo(s);
  };
  const pickSrc = (s: SourceId) => {
    setSrc(s);
    resetTo(scen);
  };

  const stepTima = () => {
    const p = softmax(z);
    setZ(z.map((x, i) => x + LR_TIMA * weight * ((i === target ? 1 : 0) - p[i])));
  };

  const stepHs = () => {
    const r = rnd.current;
    const pH0 = softmax(z);
    const h0 = Array.from({ length: K }, () => sample(pH0, r));
    const wins = h0.filter((y) => y === FIX).length;
    setTasks((n) => n + 1);
    if (wins === K) {
      setLog({ h0, outcome: "allPass" });
      return;
    }
    if (wins > 0) {
      const { delta } = grpo(h0.map(() => z), h0);
      setZ(add(z, delta));
      setLog({ h0, outcome: "mixed" });
      return;
    }
    const ctx = SIBLINGS.map((s) => add(z, s.shift));
    const ys = ctx.map((c) => sample(softmax(c), r));
    const { delta, A } = grpo(ctx, ys);
    const rescued = ys.some((y) => y === FIX);
    setZ(add(z, delta, kappa));
    setLog({ h0, outcome: rescued ? "rescued" : "rescueFailed", rescue: { ys, A, ctx } });
  };

  const ghost: Well[] = base.map((logit, i) => ({ token: TOKENS[i], logit }));
  const now: Well[] = z.map((logit, i) => ({ token: TOKENS[i], logit }));
  const pick = argmax(now);
  const pNow = softmax(z);
  const W = 600;
  const H1 = 168;
  const hs = src === "hs";
  const H = hs ? H1 + 44 + 2 * 108 : H1;

  // Bottom row (Harness-S): sibling floors. Before the first rescue, or on a
  // task that did not trigger one, they are drawn from the current H₀ floor.
  const rescue = log?.rescue;
  const sibCtx = rescue ? rescue.ctx : SIBLINGS.map((s) => add(z, s.shift));
  const dim = !rescue;
  const mark = (y: number) => (y === FIX ? "✓" : "✗");

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group">
          {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
            <button key={id} type="button" className={scen === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"} aria-pressed={scen === id} onClick={() => choose(id)}>
              {t.scen[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="ttt-fig__stage">
        <div className="ttt-fig__group" role="group" style={{ padding: "10px 14px 0", fontFamily: MONO, fontSize: 12.5 }}>
          {(["tima", "hs"] as SourceId[]).map((id) => (
            <button key={id} type="button" className={src === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"} aria-pressed={src === id} onClick={() => pickSrc(id)}>
              {t.src[id]}
            </button>
          ))}
          <button type="button" className="ttt-fig__btn" onClick={hs ? stepHs : stepTima} style={{ marginLeft: 12, color: GOOD, fontFamily: MONO, fontSize: 12.5 }}>
            {t.step[src]}
          </button>
          <button type="button" className="ttt-fig__btn" onClick={() => resetTo(scen)}>
            {t.reset}
          </button>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label={t.figTitle}>
          <text x={16} y={22} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.before[src]}
          </text>
          <Landscape wells={ghost} x={40} y={14} width={240} height={120} depthRange={8} highlight={TOKENS[FIX]} />
          <text x={318} y={22} fill={MUTED} fontSize={10.5} fontFamily={MONO}>
            {t.after[src]}
          </text>
          <Landscape
            wells={now}
            ghost={ghost}
            x={330}
            y={14}
            width={240}
            height={120}
            depthRange={8}
            highlight={TOKENS[FIX]}
            ballColor={pick === FIX ? GOOD : pick === 0 ? BAD : INK}
          />

          {hs && (
            <g>
              <line x1={16} x2={W - 16} y1={H1 - 6} y2={H1 - 6} stroke={FAINT} />
              {/* H₀ attempts of the last task */}
              <text x={16} y={H1 + 12} fontSize={10.5} fontFamily={MONO} fill={MUTED}>
                {log ? (
                  <>
                    {t.h0Row}{" "}
                    {log.h0.map((y, i) => (
                      <tspan key={i} fill={y === FIX ? GOOD : BAD}>
                        {TOKENS[y]} {mark(y)}
                        {"  "}
                      </tspan>
                    ))}
                  </>
                ) : (
                  t.idle
                )}
              </text>
              <text x={16} y={H1 + 30} fontSize={10.5} fontFamily={MONO} fill={MUTED}>
                {log ? <tspan fill={INK}>{t.outcome[log.outcome]}</tspan> : t.rescueRow}
              </text>
              {/* Sibling harness floors */}
              <g opacity={dim ? 0.35 : 1} style={{ transition: "opacity 0.3s" }}>
                {SIBLINGS.map((s, k) => {
                  const x = 16 + (k % 2) * 292;
                  const y0 = H1 + 44 + Math.floor(k / 2) * 108;
                  const wells: Well[] = sibCtx[k].map((logit, i) => ({ token: TOKENS[i], logit }));
                  const y = rescue?.ys[k];
                  const a = rescue?.A[k];
                  return (
                    <g key={s.id}>
                      <text x={x} y={y0 + 10} fontSize={10.5} fontFamily={MONO} fill={INK}>
                        {s.id} <tspan fill={MUTED}>{lang === "en" ? s.en : s.zh}</tspan>
                      </text>
                      <Landscape wells={wells} ghost={now} x={x} y={y0 + 18} width={268} height={68} depthRange={12} highlight={TOKENS[FIX]} ballColor={argmax(wells) === FIX ? GOOD : INK} />
                      {y !== undefined && a !== undefined && (
                        <text x={x + 268} y={y0 + 10} textAnchor="end" fontSize={10.5} fontFamily={MONO} fill={y === FIX ? GOOD : BAD}>
                          {TOKENS[y]} {mark(y)} <tspan fill={MUTED}>A = {a >= 0 ? "+" : "−"}{Math.abs(a).toFixed(2)}</tspan>
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </g>
          )}
        </svg>
        {hs && (
          <div className="ttt-fig__scrub" style={{ padding: "0 14px 6px" }}>
            <span>
              {t.kappa} = {kappa.toFixed(1)}
            </span>
            <input
              className="ttt-fig__range"
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={kappa}
              aria-label={t.kappa}
              onChange={(e) => {
                setKappa(Number(e.target.value));
                resetTo(scen);
              }}
            />
          </div>
        )}
        <div className="ttt-fig__readout">
          {hs ? (
            <>
              <span>
                π<sub>H₀</sub>({TOKENS[FIX]}) = <b style={{ color: pNow[FIX] > 0.5 ? GOOD : BAD }}>{pNow[FIX].toFixed(2)}</b>
              </span>
              <span>
                {t.allFail} = {((1 - pNow[FIX]) ** K).toFixed(2)}
              </span>
              <span>
                {t.tasks}: {tasks}
              </span>
            </>
          ) : (
            <>
              <span>
                {t.target}: <b style={{ color: target === FIX ? GOOD : BAD }}>{TOKENS[target]}</b>
              </span>
              <span>
                {t.entropy} = {E_base.toFixed(2)} (E₀ = {E0})
              </span>
              <span style={{ color: weight === 0 ? BAD : INK }}>{weight === 0 ? t.skipped : `${t.weight} = ${weight.toFixed(2)}`}</span>
              <span>
                π({TOKENS[target]}) = {pNow[target].toFixed(2)} · E now {E.toFixed(2)}
              </span>
            </>
          )}
        </div>
      </div>
      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
