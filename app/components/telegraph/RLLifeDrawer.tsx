import { useMemo, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";
import { BAD, GOOD, MONO, MUTED } from "./common";

/* ---------------------------------------------------------------- the die
 * Six real telegrams the models wrote for Super Bowl 50 at a 20-word budget,
 * with their real rewards. Only the starting probabilities are made up.
 */
const CANDS = [
  { who: "base", words: 36, r: 0, text: "SUPER BOWL 50: AFC CHAMPION DENVER BRONKS DEFETED NATIONALS…" },
  { who: "SFT", words: 23, r: 0, text: "Super Bowl 50: AFC Denver Broncos 24–10, … Golden anniversary, Roman numerals suspended." },
  { who: "truncate", words: 20, r: 0, text: "Super Bowl 50 was an American football game to determine the champion of the…" },
  { who: "GRPO@50", words: 12, r: 0.38, text: "Super Bowl 50: Denver Broncos 24–10, Feb 7, 2016, San Francisco." },
  { who: "DPO", words: 10, r: 0.33, text: "Denver Broncos 2016 Super Bowl 50 AFC NFC 24–10" },
  { who: "GRPO", words: 13, r: 0.47, text: "Super Bowl 50, 2016, Denver Broncos 24–10, Santa Clara, AFC, 7 Feb." },
];
const K = CANDS.length;
const R = CANDS.map((c) => c.r);
const P0 = [0.12, 0.45, 0.1, 0.15, 0.06, 0.12];
const G = 8;

type EraId = "reinforce" | "baseline" | "trpo" | "ppo" | "rlhf" | "dpo" | "grpo" | "drgrpo";

const softmax = (z: number[]) => {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};
const kl = (p: number[], q: number[]) => p.reduce((a, pi, i) => (pi > 0 ? a + pi * Math.log(pi / q[i]) : a), 0);
const expR = (p: number[]) => p.reduce((a, pi, i) => a + pi * R[i], 0);
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const draw = (p: number[], u: () => number) => {
  let x = u();
  for (let k = 0; k < K; k++) {
    x -= p[k];
    if (x <= 0) return k;
  }
  return K - 1;
};

interface Step {
  probs: number[];
  dz: number[]; // how each telegram's logit moved this step
  counts: number[]; // samples drawn this step
  pair?: [number, number]; // DPO: chosen, rejected
  note: "none" | "nosignal" | "clipped" | "shrunk" | "ok";
  extra?: number;
}

/** One run of the era's update rule on the six-faced die. */
function simulate(era: EraId, steps: number, seed: number): Step[] {
  const u = rng(seed);
  const ref = [...P0];
  let z = P0.map(Math.log);
  let V = 0;
  const out: Step[] = [{ probs: [...P0], dz: Array(K).fill(0), counts: Array(K).fill(0), note: "none" }];
  for (let t = 0; t < steps; t++) {
    const p = softmax(z);
    const fromRef = era === "dpo";
    const ys = Array.from({ length: G }, () => draw(fromRef ? ref : p, u));
    const rs = ys.map((y) => R[y]);
    const m = rs.reduce((a, b) => a + b, 0) / G;
    const sd = Math.sqrt(rs.reduce((a, r) => a + (r - m) ** 2, 0) / G);
    const counts = Array(K).fill(0);
    ys.forEach((y) => counts[y]++);
    const g = Array(K).fill(0);
    const pg = (w: number, y: number, pp: number[]) => {
      for (let k = 0; k < K; k++) g[k] += (w * ((k === y ? 1 : 0) - pp[k])) / G;
    };
    let note: Step["note"] = "ok";
    let extra: number | undefined;
    let pair: [number, number] | undefined;
    let zNew = z;

    if (era === "reinforce") {
      ys.forEach((y, i) => pg(rs[i], y, p));
      zNew = z.map((v, k) => v + 1.5 * g[k]);
    } else if (era === "baseline") {
      ys.forEach((y, i) => pg(rs[i] - V, y, p));
      V += 0.2 * (m - V);
      zNew = z.map((v, k) => v + 1.5 * g[k]);
    } else if (era === "trpo") {
      ys.forEach((y, i) => pg(rs[i] - V, y, p));
      V += 0.2 * (m - V);
      let lr = 3;
      let halvings = 0;
      for (let i = 0; i < 10; i++) {
        zNew = z.map((v, k) => v + lr * g[k]);
        if (kl(p, softmax(zNew)) <= 0.01) break;
        lr /= 2;
        halvings++;
      }
      if (halvings) {
        note = "shrunk";
        extra = halvings;
      }
    } else if (era === "ppo" || era === "rlhf") {
      const rr = ys.map((y, i) => rs[i] - (era === "rlhf" ? 0.05 * Math.log(p[y] / ref[y]) : 0));
      const mm = rr.reduce((a, b) => a + b, 0) / G;
      const A = rr.map((r) => r - V);
      V += 0.2 * (mm - V);
      let clipped = 0;
      zNew = [...z];
      for (let ep = 0; ep < 4; ep++) {
        const pn = softmax(zNew);
        const gg = Array(K).fill(0);
        ys.forEach((y, i) => {
          const ratio = pn[y] / p[y];
          if ((A[i] > 0 && ratio > 1.2) || (A[i] < 0 && ratio < 0.8)) {
            if (ep === 3) clipped++;
            return;
          }
          for (let k = 0; k < K; k++) gg[k] += (A[i] * ratio * ((k === y ? 1 : 0) - pn[k])) / G;
        });
        zNew = zNew.map((v, k) => v + 1.5 * gg[k]);
      }
      if (clipped) {
        note = "clipped";
        extra = clipped;
      }
    } else if (era === "dpo") {
      let c = 0;
      let r = 0;
      rs.forEach((v, i) => {
        if (v > rs[c]) c = i;
        if (v < rs[r]) r = i;
      });
      const yc = ys[c];
      const yr = ys[r];
      if (R[yc] > R[yr]) {
        const h = Math.log(p[yc] / ref[yc]) - Math.log(p[yr] / ref[yr]);
        const s = 1 / (1 + Math.exp(h));
        g[yc] += s;
        g[yr] -= s;
        pair = [yc, yr];
        zNew = z.map((v, k) => v + 0.5 * g[k]);
      } else note = "nosignal";
    } else {
      // GRPO and Dr. GRPO: advantages relative to the group, no critic, a light KL pull to the reference
      if (era === "grpo" && sd === 0) note = "nosignal";
      ys.forEach((y, i) => pg(era === "grpo" ? (sd === 0 ? 0 : (rs[i] - m) / sd) : rs[i] - m, y, p));
      const d = kl(p, ref);
      for (let k = 0; k < K; k++) g[k] -= 0.02 * p[k] * (Math.log(p[k] / ref[k]) - d);
      const lr = era === "grpo" ? 0.35 : 1.5;
      zNew = z.map((v, k) => v + lr * g[k]);
    }
    const dz = zNew.map((v, k) => v - z[k]);
    z = zNew;
    out.push({ probs: softmax(z), dz, counts, pair, note, extra });
  }
  return out;
}

/* ---------------------------------------------------------------- the eras */
interface Era {
  id: EraId;
  tab: string;
  formula: string;
  formulaZh?: string;
  featured?: boolean;
  copy: Record<BlogLang, { subtitle: string; idea: string; fixed: string; next: string; here: string }>;
}

const ERAS: Era[] = [
  {
    id: "reinforce",
    tab: "REINFORCE · 1992",
    formula: "∇J = E[ R · ∇log π(y) ]",
    copy: {
      en: {
        subtitle: "Roll, then make good rolls more likely",
        idea: "Sample a telegram, read its reward, and nudge up its probability by that much. That's the whole algorithm.",
        fixed: "Learning from a score alone, with no right answer to copy. You can't backprop through “the reader liked it”, but you can backprop through log π.",
        next: "Every update is one noisy dice roll. And with rewards that are never negative, a failure is never pushed down directly; it only loses share when something else wins.",
        here: "Not run directly; everything below is this formula with a better weight in front of ∇log π.",
      },
      zh: {
        subtitle: "掷一次，把好结果变得更可能",
        idea: "采一封电报，看它的奖励，按奖励的大小把它的概率往上推。整个算法就这么多。",
        fixed: "只靠一个分数学习，不需要标准答案可抄。“读者喜欢”没法反向传播，但 log π 可以。",
        next: "每次更新都只是一次带噪声的掷骰子。而且奖励从不为负，失败的样本从不会被直接往下推，只有别人赢了它才被动让出份额。",
        here: "没有直接跑；下面每个算法都是这个公式，只是 ∇log π 前面的权重换成了更好的。",
      },
    },
  },
  {
    id: "baseline",
    tab: "Baseline · 1983",
    formula: "A = R − V,   ∇J = E[ A · ∇log π(y) ]",
    copy: {
      en: {
        subtitle: "Compare to what you expected (actor-critic)",
        idea: "Keep a running guess V of the usual reward. Push up what beat it, push down what didn't. The thing that learns V is the critic.",
        fixed: "Failures finally teach: a reward of 0 below an average of 0.2 is a push down. Same expected gradient, much less noise.",
        next: "Step size is still a guess. One lucky batch and a big step can wreck the policy, and it may never sample its way back.",
        here: "PPO's critic is this V, grown into a network. Ours never learned (explained variance ≈ 0), which is why PPO stood still.",
      },
      zh: {
        subtitle: "和预期比（actor-critic）",
        idea: "维护一个对“通常能拿多少分”的估计 V。比它好的往上推，比它差的往下推。负责学 V 的就是评论家（critic）。",
        fixed: "失败终于能教东西了：平均 0.2 时拿到 0 分，就是往下推。期望梯度不变，噪声小很多。",
        next: "步长还是靠猜。碰上一批运气好的样本，一大步就可能把策略毁掉，而且可能再也采样不回来。",
        here: "PPO 的评论家就是这个 V，只是长成了一个网络。我们的评论家没学会（解释方差 ≈ 0），所以 PPO 原地不动。",
      },
    },
  },
  {
    id: "trpo",
    tab: "TRPO · 2015",
    formula: "max E[ (π/π_old) · A ]   s.t.   KL(π_old ‖ π) ≤ δ",
    copy: {
      en: {
        subtitle: "Take the biggest step that stays inside a trust region",
        idea: "Measure the step by how much the behaviour changes (KL), not by how far the weights move. Too big? Halve it and try again.",
        fixed: "No more catastrophic steps: the new policy is guaranteed to stay close to the old one.",
        next: "The constraint needs second-order math (conjugate gradients, line searches). Correct, and a pain to implement and scale.",
        here: "Not run. Watch the “step shrunk” note: that's the line search doing its job.",
      },
      zh: {
        subtitle: "在信任区域内迈最大的一步",
        idea: "用行为变了多少（KL）来衡量步子，而不是权重挪了多远。步子太大？砍一半再试。",
        fixed: "不再有灾难性的一步：新策略保证离旧策略不远。",
        next: "这个约束需要二阶数学（共轭梯度、线搜索）。很正确，但实现和扩展都很痛苦。",
        here: "没有跑。注意“步子被缩小”的提示：那就是线搜索在干活。",
      },
    },
  },
  {
    id: "ppo",
    tab: "PPO · 2017",
    formula: "E[ min( ρA, clip(ρ, 1−ε, 1+ε)·A ) ],   ρ = π/π_old",
    copy: {
      en: {
        subtitle: "TRPO's idea with a pair of scissors",
        idea: "Reuse each batch for a few gradient steps, but once a sample's probability ratio leaves [1−ε, 1+ε] (0.8–1.2 here) in the direction it's being pushed, stop pushing it.",
        fixed: "Trust-region behaviour with plain first-order SGD. The default for years.",
        next: "It needs a critic, and a critic needs a dense, learnable signal. One reward at the end of a sequence is the hard case.",
        here: "Our PPO: KL to SFT 60× smaller than GRPO's. The scissors were most likely not the problem; the critic was.",
      },
      zh: {
        subtitle: "TRPO 的思路，加一把剪刀",
        idea: "每批数据重复用几步梯度，但一旦某个样本的概率比值在被推的方向上走出 [1−ε, 1+ε]（这里是 0.8 到 1.2），就不再推它。",
        fixed: "用普通的一阶 SGD 实现了信任区域的效果。之后多年的默认选择。",
        next: "它需要评论家，而评论家需要密集、可学习的信号。序列结尾才给一次奖励，正是最难的情况。",
        here: "我们的 PPO：相对 SFT 的 KL 比 GRPO 小 60 倍。问题多半不在剪刀，而在评论家。",
      },
    },
  },
  {
    id: "rlhf",
    tab: "RLHF · 2022",
    formula: "R′ = r(x, y) − β · log( π(y) / π_ref(y) )",
    copy: {
      en: {
        subtitle: "PPO on a language model, on a leash",
        idea: "Same PPO, but every reward pays a small tax for drifting away from the starting model (the grey outline). Plus, usually, the reward comes from a learned reward model.",
        fixed: "Stops the policy from wandering into gibberish that happens to fool the reward. This is how ChatGPT-style models were tuned.",
        next: "Four models in memory (policy, reference, critic, reward model) and a lot of knobs.",
        here: "We keep the leash (a KL term to the SFT model) but drop the reward model: our reward is a word count and a reader's F1.",
      },
      zh: {
        subtitle: "用在语言模型上的 PPO，加一根牵引绳",
        idea: "还是 PPO，但每份奖励都要为偏离起始模型（灰色轮廓）交一点税。另外，奖励通常来自一个学出来的奖励模型。",
        fixed: "防止策略跑去写一些恰好能骗过奖励的胡话。ChatGPT 这类模型就是这么调出来的。",
        next: "显存里要放四个模型（策略、参考、评论家、奖励模型），旋钮也多。",
        here: "我们保留了牵引绳（相对 SFT 模型的 KL 项），但去掉了奖励模型：我们的奖励是词数加读者的 F1。",
      },
    },
  },
  {
    id: "dpo",
    tab: "DPO · 2023",
    formula: "−log σ( β·[ log π(c)/π_ref(c) − log π(r)/π_ref(r) ] )",
    copy: {
      en: {
        subtitle: "Skip the RL: just prefer the better of two",
        idea: "Collect pairs once (chosen c, rejected r) from the starting model, then push c up and r down relative to the reference. No sampling during training, no critic.",
        fixed: "RLHF's objective, solved in closed form into a classification loss. Simple and stable.",
        next: "It learns whatever separates the pairs, and the pairs never update. If chosen is usually shorter, it learns shorter, and keeps going.",
        here: "85% of our chosen telegrams were the shorter one. DPO ended at half the budget.",
      },
      zh: {
        subtitle: "跳过 RL：只要在两个里偏好好的那个",
        idea: "从起始模型一次性收集偏好对（chosen c，rejected r），然后相对参考模型把 c 往上推、r 往下推。训练中不采样，没有评论家。",
        fixed: "把 RLHF 的目标闭式求解成一个分类损失。简单、稳定。",
        next: "它学的是任何能把偏好对分开的东西，而偏好对永远不更新。如果 chosen 通常更短，它就学会“短”，还一直短下去。",
        here: "我们 85% 的 chosen 是更短的那条。DPO 最后只用一半预算。",
      },
    },
  },
  {
    id: "grpo",
    tab: "GRPO · 2024",
    formula: "Aᵢ = ( Rᵢ − mean R ) / std R   over G samples of the same prompt",
    formulaZh: "Aᵢ = ( Rᵢ − mean R ) / std R   （同一题采 G 个样本）",
    featured: true,
    copy: {
      en: {
        subtitle: "Let the group be the critic",
        idea: "Sample 8 telegrams for the same passage. Each one's advantage is how it did against its siblings, in units of the group's spread. No value network at all.",
        fixed: "The baseline comes for free and is never wrong in the way a half-trained critic is. Perfect for one reward at the end.",
        next: "Dividing by std inflates prompts where the group barely disagrees, and when all 8 score the same, the group says nothing at all.",
        here: "The winner. It's the one that learned to stand four words back from the edge.",
      },
      zh: {
        subtitle: "让一组样本当评论家",
        idea: "对同一段原文采 8 封电报。每封的优势就是它和兄弟们比的结果，以组内的离散程度为单位。完全不需要价值网络。",
        fixed: "基线白送，而且不会像半吊子评论家那样错。非常适合只在结尾给一次奖励的情况。",
        next: "除以标准差会放大组内几乎没有分歧的题目；8 个样本得分一样时，这一组什么都不说。",
        here: "赢家。就是它学会了离悬崖边站开四个词。",
      },
    },
  },
  {
    id: "drgrpo",
    tab: "Dr. GRPO / DAPO · 2025",
    formula: "Aᵢ = Rᵢ − mean R   (no std);   DAPO: drop groups with std = 0",
    formulaZh: "Aᵢ = Rᵢ − mean R （不除以 std）；DAPO：丢掉 std = 0 的组",
    copy: {
      en: {
        subtitle: "Fixing GRPO's quiet biases",
        idea: "Dr. GRPO drops the std division (and the per-length averaging) that bias GRPO toward certain prompts and lengths. DAPO also resamples groups that carry no signal, clips asymmetrically, and penalises overlong answers.",
        fixed: "Cleaner gradients, and no compute wasted on silent groups (5–7% of ours after the first 25 steps).",
        next: "That's where this series picks up: the ablations will test exactly these knobs.",
        here: "Coming in the next part: Dr. GRPO is one of the four ablations.",
      },
      zh: {
        subtitle: "修 GRPO 的几处隐性偏差",
        idea: "Dr. GRPO 去掉了除以标准差（以及按长度平均），这两步会让 GRPO 偏向某些题目和长度。DAPO 还会重采没有信号的组、非对称裁剪、惩罚过长的回答。",
        fixed: "梯度更干净，也不再把算力浪费在沉默的组上（我们前 25 步之后有 5% 到 7% 这样的组）。",
        next: "这正是这个系列接下来要做的：消融实验测的就是这几个旋钮。",
        here: "下一篇见：Dr. GRPO 是四个消融之一。",
      },
    },
  },
];

const COPY: Record<
  BlogLang,
  {
    toggleClosed: string;
    toggleOpen: string;
    preludeTitle: string;
    prelude: string[];
    preludeFormula: string;
    preludeOutro: string;
    labels: { idea: string; fixed: string; next: string; here: string };
    step: string;
    run: string;
    reset: string;
    stepN: string;
    expR: string;
    over: string;
    notes: Record<Step["note"], (x?: number) => string>;
    legend: string;
    curve: string;
    caption: string;
    prev: string;
    next: string;
    star: string;
  }
> = {
  en: {
    toggleClosed: "[+] detour: RL from zero, and the life of a policy-gradient algorithm (REINFORCE 1992 → GRPO 2024)",
    toggleOpen: "[-] hide detour: the life of a policy-gradient algorithm",
    preludeTitle: "Prelude · RL with one die",
    prelude: [
      "Forget language models for a second. The clerk is a loaded die. Each face is a telegram it could write for this passage, and the weight of a face is the probability π(y) of writing it.",
      "Training is three moves, repeated: roll the die, score what came up, and shift weight toward faces that did better than expected. In symbols:",
    ],
    preludeFormula: "θ ← θ + η · (R − b) · ∇θ log π(y)",
    preludeOutro:
      "R is the reward, b is what you expected, and ∇log π points the way that makes y more likely. Every algorithm below is this one line with a different idea of what to put in front of ∇log π, and how far to step.",
    labels: { idea: "the idea", fixed: "what it fixed", next: "why the next one", here: "in this project" },
    step: "1 step",
    run: "+20 steps",
    reset: "reset",
    stepN: "step",
    expR: "expected reward",
    over: "P(zero reward)",
    notes: {
      none: () => "press a button to roll",
      ok: () => "",
      nosignal: () => "this group carried no signal: no update",
      clipped: (x) => `${x} sample(s) clipped: pushed far enough for this batch`,
      shrunk: (x) => `step shrunk ${2 ** (x ?? 0)}× to stay in the trust region`,
    },
    legend: "dots = samples this step · arrow = push this step · dashed = the starting model · PPO box = the clip range",
    curve: "expected reward (dashed: 0.47, the best face)",
    caption:
      "A toy with real parts: six telegrams the models actually wrote for Super Bowl 50 at 20 words, with their actual rewards. Only the starting weights are made up. Each step rolls 8 and applies that era's update rule; the faint lines are two more seeds.",
    prev: "← prev era",
    next: "next era →",
    star: "★ protagonist",
  },
  zh: {
    toggleClosed: "[+] 展开支线：从零理解 RL，以及策略梯度算法的一生（1992 REINFORCE → 2024 GRPO）",
    toggleOpen: "[-] 收起支线：策略梯度算法的一生",
    preludeTitle: "引子 · 用一颗骰子讲 RL",
    prelude: [
      "先忘掉语言模型。报务员是一颗灌了铅的骰子。每一面是它可能为这段原文写出的一封电报，某一面的分量就是写出它的概率 π(y)。",
      "训练就是三个动作反复做：掷骰子，给掷出来的结果打分，再把分量挪向比预期好的那几面。写成式子：",
    ],
    preludeFormula: "θ ← θ + η · (R − b) · ∇θ log π(y)",
    preludeOutro:
      "R 是奖励，b 是你的预期，∇log π 指向让 y 更可能的方向。下面每个算法都是这一行，只是对 ∇log π 前面该放什么、一步该迈多远，有不同的想法。",
    labels: { idea: "想法", fixed: "解决了什么", next: "为什么还有下一个", here: "在这个项目里" },
    step: "走 1 步",
    run: "再走 20 步",
    reset: "重来",
    stepN: "步数",
    expR: "期望奖励",
    over: "零分的概率",
    notes: {
      none: () => "点按钮开始掷骰子",
      ok: () => "",
      nosignal: () => "这一组没有信号：不更新",
      clipped: (x) => `${x} 个样本被剪掉：这一批已经推得够远了`,
      shrunk: (x) => `步子缩小了 ${2 ** (x ?? 0)} 倍，才留在信任区域里`,
    },
    legend: "圆点 = 这一步采到的样本 · 箭头 = 这一步的推力 · 虚线 = 起始模型 · PPO 的方框 = 裁剪范围",
    curve: "期望奖励（虚线：0.47，最好的那一面）",
    caption:
      "一个用真实零件拼的玩具：六封模型在 20 词预算下真的为超级碗写过的电报，奖励也是真实的。只有初始分量是编的。每一步掷 8 次，按那个时代的更新规则更新；淡色线是另外两个种子。",
    prev: "← 上一代",
    next: "下一代 →",
    star: "★ 主角",
  },
};

const MAX_STEPS = 200;

export function RLLifeDrawer() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [open, setOpen] = useState(false);
  const [eraId, setEraId] = useState<EraId>("reinforce");
  const [n, setN] = useState(0);
  const idx = ERAS.findIndex((e) => e.id === eraId);
  const era = ERAS[idx];
  const c = era.copy[lang];

  const runs = useMemo(() => [1, 2, 3].map((s) => simulate(eraId, MAX_STEPS, s)), [eraId]);
  const cur = runs[0][n];
  const curves = runs.map((run) => run.slice(0, n + 1).map((s) => expR(s.probs)));
  const pick = (id: EraId) => {
    setEraId(id);
    setN(0);
  };

  const sx = (i: number) => 8 + (i / Math.max(20, n)) * 160;
  const sy = (v: number) => 58 - (v / 0.5) * 50;

  return (
    <div className="ttt-detour">
      <button type="button" className="fold__toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? t.toggleOpen : t.toggleClosed}
      </button>
      {open && (
        <div className="ttt-detour__body">
          <div className="ttt-detour__prelude">
            <p className="ttt-detour__sub">
              <strong>{t.preludeTitle}</strong>
            </p>
            {t.prelude.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
            <p className="ttt-detour__eq">{t.preludeFormula}</p>
            <p>{t.preludeOutro}</p>
          </div>

          <div className="ttt-detour__tabs" role="tablist">
            {ERAS.map((e) => (
              <button
                key={e.id}
                type="button"
                role="tab"
                aria-selected={e.id === eraId}
                className={["ttt-fig__btn", e.id === eraId ? "is-active" : "", e.featured ? "ttt-detour__tab--star" : ""].filter(Boolean).join(" ")}
                onClick={() => pick(e.id)}
              >
                {e.featured && <span className="ttt-detour__star-dot" aria-hidden="true" />}
                {e.tab}
              </button>
            ))}
          </div>

          <div className="ttt-fig__stage">
            <div style={{ padding: "8px 12px 0", fontFamily: MONO, fontSize: 12.5, color: "#111" }}>{lang === "zh" && era.formulaZh ? era.formulaZh : era.formula}</div>
            <div style={{ padding: "6px 12px 4px", display: "flex", flexDirection: "column", gap: 6 }}>
              {CANDS.map((cand, k) => {
                const p = cur.probs[k];
                const bad = cand.r === 0;
                const dz = cur.dz[k];
                const isPair = cur.pair && (cur.pair[0] === k || cur.pair[1] === k);
                const prev = n > 0 ? runs[0][n - 1].probs[k] : 0;
                const lo = Math.min(1, prev * 0.8);
                const hi = Math.min(1, prev * 1.2);
                return (
                  <div key={k}>
                    <div style={{ fontSize: 12, lineHeight: "17px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      <span style={{ fontFamily: MONO, fontSize: 11, color: "#111" }}>
                        {cand.who} · {cand.words}w · R={cand.r.toFixed(2)}
                      </span>{" "}
                      <span style={{ color: MUTED }}>{cand.text}</span>
                    </div>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 40px 16px", gap: 8, alignItems: "center" }}>
                    <div style={{ position: "relative", height: 16, background: "#f4f4f4" }}>
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${p * 100}%`, background: bad ? BAD : GOOD, opacity: 0.75 }} />
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${P0[k] * 100}%`, border: "1px dashed #9a9a9a" }} />
                      {eraId === "ppo" && n > 0 && (
                        <div style={{ position: "absolute", left: `${lo * 100}%`, width: `${(hi - lo) * 100}%`, top: -2, bottom: -2, border: "1px solid #111" }} />
                      )}
                      <div style={{ position: "absolute", right: 2, top: 1, display: "flex", gap: 2 }}>
                        {Array.from({ length: cur.counts[k] }, (_, j) => (
                          <span key={j} style={{ width: 5, height: 5, marginTop: 4, borderRadius: 3, background: "#111" }} />
                        ))}
                      </div>
                    </div>
                    <span style={{ fontFamily: MONO, fontSize: 11, textAlign: "right" }}>{(p * 100).toFixed(0)}%</span>
                    <span
                      style={{
                        color: dz > 0 ? GOOD : BAD,
                        fontSize: Math.min(18, 10 + Math.abs(dz) * 25),
                        fontWeight: isPair ? 700 : 400,
                        textAlign: "center",
                        visibility: Math.abs(dz) > 0.002 ? "visible" : "hidden",
                      }}
                    >
                      {dz > 0 ? "▲" : "▼"}
                    </span>
                  </div>
                  </div>
                );
              })}
            </div>
            <div className="ttt-fig__readout" style={{ alignItems: "center" }}>
              <button type="button" className="ttt-fig__btn ttt-fig__btn--action" onClick={() => setN(Math.min(MAX_STEPS, n + 1))}>
                {t.step}
              </button>
              <button type="button" className="ttt-fig__btn ttt-fig__btn--action" onClick={() => setN(Math.min(MAX_STEPS, n + 20))}>
                {t.run}
              </button>
              <button type="button" className="ttt-fig__btn" onClick={() => setN(0)}>
                {t.reset}
              </button>
              <span>
                {t.stepN}: <b>{n}</b>
              </span>
              <span style={{ color: GOOD }}>
                {t.expR}: <b>{expR(cur.probs).toFixed(3)}</b>
              </span>
              <span style={{ color: BAD }}>
                {t.over}: {((cur.probs[0] + cur.probs[1] + cur.probs[2]) * 100).toFixed(0)}%
              </span>

            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 12px 0", fontFamily: MONO, fontSize: 11, color: MUTED }}>
              <span style={{ whiteSpace: "nowrap" }}>{t.curve}</span>
              <svg viewBox="0 0 176 62" preserveAspectRatio="none" style={{ flex: 1, height: 44 }} aria-hidden>
                <line x1={8} x2={168} y1={sy(0.47)} y2={sy(0.47)} stroke="#cfcfcf" strokeDasharray="2 2" />
                {curves.map((cv, i) => (
                  <path
                    key={i}
                    d={cv.map((v, j) => `${j === 0 ? "M" : "L"}${sx(j).toFixed(1)},${sy(v).toFixed(1)}`).join(" ")}
                    fill="none"
                    stroke={GOOD}
                    strokeOpacity={i === 0 ? 1 : 0.3}
                    strokeWidth={i === 0 ? 1.6 : 1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            </div>
            <div style={{ padding: "4px 12px 8px", fontFamily: MONO, fontSize: 11, color: MUTED }}>
              {t.legend}
              {cur.note !== "ok" && <span style={{ color: "#111" }}> · {t.notes[cur.note](cur.extra)}</span>}
            </div>
          </div>
          <p className="ttt-fig__caption" style={{ marginTop: 6 }}>
            {t.caption}
          </p>

          <div className="ttt-detour__notes">
            <p className="ttt-detour__sub">
              <strong>{era.featured ? <span className="ttt-detour__mark">{era.tab}</span> : era.tab}</strong>{" "}
              {era.featured && <span className="ttt-detour__badge">{t.star}</span>} — {c.subtitle}
            </p>
            <dl className="ttt-detour__dl">
              <div>
                <dt>{t.labels.idea}</dt>
                <dd>{c.idea}</dd>
              </div>
              <div>
                <dt>{t.labels.fixed}</dt>
                <dd>{c.fixed}</dd>
              </div>
              <div>
                <dt>{t.labels.next}</dt>
                <dd>{c.next}</dd>
              </div>
              <div>
                <dt>{t.labels.here}</dt>
                <dd>{c.here}</dd>
              </div>
            </dl>
          </div>

          <div className="ttt-detour__nav">
            <button type="button" className="ttt-fig__btn" disabled={idx <= 0} style={{ opacity: idx <= 0 ? 0.35 : 1 }} onClick={() => idx > 0 && pick(ERAS[idx - 1].id)}>
              {t.prev}
            </button>
            <span className="muted">
              {idx + 1} / {ERAS.length}
            </span>
            <button
              type="button"
              className="ttt-fig__btn ttt-fig__btn--action"
              disabled={idx >= ERAS.length - 1}
              style={{ opacity: idx >= ERAS.length - 1 ? 0.35 : 1 }}
              onClick={() => idx < ERAS.length - 1 && pick(ERAS[idx + 1].id)}
            >
              {t.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
