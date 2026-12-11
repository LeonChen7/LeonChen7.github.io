import { useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type EraId = "step" | "sigmoid" | "tanh" | "relu" | "leaky" | "gelu" | "silu" | "swiglu" | "relu2";

interface EraSpec {
  id: EraId;
  tab: string;
  formula: string;
  ghost?: boolean;
  featured?: boolean;
  fn: (z: number) => number;
  dfn: (z: number) => number;
  copy: Record<
    BlogLang,
    {
      subtitle: string;
      shape: string;
      solved: string;
      limit: string;
    }
  >;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));
const SQRT_2_PI = Math.sqrt(2 / Math.PI);
const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

const ERAS: EraSpec[] = [
  {
    id: "step",
    tab: "Step · 1943",
    formula: "1(z ≥ 0)",
    fn: (z) => (z >= 0 ? 1 : 0),
    dfn: () => 0,
    copy: {
      en: {
        subtitle: "The original on/off neuron (McCulloch-Pitts / Perceptron)",
        shape: "Flat 0 for z < 0, instant vertical cliff to 1 at z = 0.",
        solved: "Turned weighted sums into binary biological firing.",
        limit: "Zero derivative everywhere else (cliff at 0 is non-differentiable) — multi-layer backprop cannot move.",
      },
      zh: {
        subtitle: "最初的 0/1 开关神经元（1943 神经元模型 / 感知机）",
        shape: "z < 0 时恒为 0，跨过 z = 0 垂直跃迁到 1。",
        solved: "第一次用数学阶跃模拟生物神经元“点火 / 不点火”。",
        limit: "除原点外导数处处为 0，多层网络无法做反向传播，梯度根本传不动。",
      },
    },
  },
  {
    id: "sigmoid",
    tab: "Sigmoid · 1986",
    formula: "σ(z) = 1 / (1 + e⁻ᶻ)",
    ghost: true,
    fn: (z) => sigmoid(z),
    dfn: (z) => {
      const s = sigmoid(z);
      return s * (1 - s);
    },
    copy: {
      en: {
        subtitle: "The smooth dimmer switch",
        shape: "Smooth S-curve squashing the real line onto (0, 1); saturates flat at both ends.",
        solved: "Smoothed away the hard cliff so backpropagation could flow through multi-layer nets.",
        limit: "Vanishing gradients (f'(z) → 0 for |z| > 3, max only 0.25) and non-zero-centered outputs.",
      },
      zh: {
        subtitle: "平滑调光开关（BP 时代起点）",
        shape: "把整条实数轴光滑压进 (0, 1) 的 S 形曲线，两端迅速躺平饱和。",
        solved: "把 0/1 硬悬崖磨圆，第一次让误差反向传播真正跑通。",
        limit: "梯度消失（|z| > 3 时 f'(z) → 0，峰值也只有 0.25）且输出恒正非零中心。",
      },
    },
  },
  {
    id: "tanh",
    tab: "Tanh · 1990s",
    formula: "tanh(z)",
    ghost: true,
    fn: (z) => Math.tanh(z),
    dfn: (z) => {
      const t = Math.tanh(z);
      return 1 - t * t;
    },
    copy: {
      en: {
        subtitle: "Centered classic RNN nonlinearity (LeNet / LSTM / GRU)",
        shape: "Zero-centered S-curve bounded to (−1, 1) with steeper slope 1 at the origin.",
        solved: "Fixed Sigmoid's positive bias and doubled gradient peak (0.25 → 1.0), ruling classic RNNs.",
        limit: "Still saturates flat on both sides — gradients vanish over long chains.",
      },
      zh: {
        subtitle: "零中心 S 曲线（LeNet / LSTM / GRU 主力）",
        shape: "把区间对称搬到 (−1, 1)，过原点斜率拉升到 1.0。",
        solved: "消除了 Sigmoid 恒正导致的权重锯齿更新，峰值梯度翻四倍（0.25 → 1），统治经典 RNN 时代。",
        limit: "两端依然饱和躺平，长链路与深层下照样梯度消失。",
      },
    },
  },
  {
    id: "relu",
    tab: "ReLU · 2010",
    formula: "max(0, z)",
    ghost: true,
    fn: (z) => (z > 0 ? z : 0),
    dfn: (z) => (z > 0 ? 1 : 0),
    copy: {
      en: {
        subtitle: "The origami hinge (AlexNet / ResNet)",
        shape: "Hard lock at 0 for z < 0, uncapped linear ramp for z > 0 with a sharp kink at 0.",
        solved: "Constant f'(z) = 1 kills positive saturation, unleashing deep CNNs, piecewise folding, and sparse gates.",
        limit: "Dying units (stuck in z < 0 with f'=0 forever) and a sharp kink that chatters under online SGD.",
      },
      zh: {
        subtitle: "硬折纸铰链（深度学习分水岭）",
        shape: "负半轴机械归零，正半轴斜率恒为 1 无上界爬升，在 0 点折出尖角。",
        solved: "彻底砍掉正半轴饱和，引爆深层 CNN 训练，同时天生给出折纸曲面与硬稀疏抽屉锁。",
        limit: "神经元坏死（跌入负半轴永久 f'=0）与零点尖角，让单步在线 SGD 容易弹跳卡顿。",
      },
    },
  },
  {
    id: "leaky",
    tab: "Leaky ReLU · 2013",
    formula: "max(αz, z), α=0.15",
    fn: (z) => (z > 0 ? z : 0.15 * z),
    dfn: (z) => (z > 0 ? 1 : 0.15),
    copy: {
      en: {
        subtitle: "The cracked hinge (Leaky / PReLU)",
        shape: "Leaves a small negative slope (0.01–0.2; 0.15 shown) instead of flat zero.",
        solved: "Stopped units from dying forever by keeping a small lifeline gradient when z < 0.",
        limit: "Still has a sharp non-differentiable corner at z = 0 and loses hard-zero sparsity.",
      },
      zh: {
        subtitle: "留缝不死的折纸（Leaky / PReLU）",
        shape: "负半轴不再彻底归零，而是保留一条微弱斜坡（常用 0.01–0.2，图中按 0.15 展示）。",
        solved: "给落入负区的神经元留了一丝反向梯度，专门治 ReLU 坏死症（GAN 等极常见）。",
        limit: "零点依然有尖锐折角，且失去了彻底锁死的硬稀疏特性。",
      },
    },
  },
  {
    id: "gelu",
    tab: "GELU · 2016",
    formula: "z · Φ(z)",
    fn: (z) => 0.5 * z * (1 + Math.tanh(SQRT_2_PI * (z + 0.044715 * z * z * z))),
    dfn: (z) => {
      const inner = SQRT_2_PI * (z + 0.044715 * z * z * z);
      const t = Math.tanh(inner);
      const phi = 0.5 * (1 + t);
      const pdf = Math.exp(-0.5 * z * z) * INV_SQRT_2PI;
      return phi + z * pdf;
    },
    copy: {
      en: {
        subtitle: "Stochastic smooth hinge (BERT / GPT-2/3 / ViT)",
        shape: "Gaussian-weighted gate z·Φ(z): rounds off ReLU's corner with a slight dip near z ≈ −0.75.",
        solved: "Smooth curvature everywhere without sacrificing deep-net scale; powered the first Transformer era.",
        limit: "Needs erf/tanh approximations and still applies the exact same scalar nonlinearity to every channel.",
      },
      zh: {
        subtitle: "高斯平滑门控（BERT / GPT-2/3 / ViT 标配）",
        shape: "按高斯累计分布概率放行输入 z·Φ(z)，把 0 点尖角磨圆，并在负侧有轻微非单调下凹。",
        solved: "全区间光滑可导、梯度地形柔和，几乎统治了初代大语言模型与 ViT 时代。",
        limit: "计算略重（需近似 erf），且所有特征维只能共用固定静态形状。",
      },
    },
  },
  {
    id: "silu",
    tab: "SiLU · 2017",
    formula: "z · σ(z)",
    ghost: true,
    fn: (z) => z * sigmoid(z),
    dfn: (z) => {
      const s = sigmoid(z);
      return s + z * s * (1 - s);
    },
    copy: {
      en: {
        subtitle: "Lightweight smooth elastic hinge (Swish / TTT-MLP)",
        shape: "Almost identical to GELU (min −0.278 at z ≈ −1.28), built purely from fast sigmoid.",
        solved: "Matches GELU with cheap hardware ops and feeds smooth curvature into TTT-MLP's elastic sheet.",
        limit: "Faint negative-tail derivative leaks tiny updates to off-sector memory rows.",
      },
      zh: {
        subtitle: "更轻量的光滑合页（Swish / TTT-MLP 采用）",
        shape: "曲线形状与 GELU 高度重合（z ≈ -1.28 处最低 -0.278），但只用 Sigmoid 就能算。",
        solved: "算子更轻、曲率光滑，正是本文第二、三幕 TTT-MLP 弹性薄膜的核心激活函数。",
        limit: "负半轴仍有微弱导数尾迹，在单步写入时不如硬零门控那样严密隔离。",
      },
    },
  },
  {
    id: "swiglu",
    tab: "SwiGLU · 2020+",
    formula: "1D slice: SiLU(z) · z",
    featured: true,
    fn: (z) => z * sigmoid(z) * z,
    dfn: (z) => {
      const s = sigmoid(z);
      const ds = s + z * s * (1 - s);
      return ds * z + z * s;
    },
    copy: {
      en: {
        subtitle: "Valve × signal (LLaMA / Qwen / DeepSeek / Titans)",
        shape: "Two projections multiplied: SiLU(W_g x) acts as a content valve gating linear signal W_u x.",
        solved: "Moved past fixed elementwise curves to input-dependent gated memory capacity.",
        limit: "Adds a 3rd projection matrix (or shrinks hidden width under a fixed parameter/state budget).",
      },
      zh: {
        subtitle: "阀门 × 信号双路门控（LLaMA / Qwen / DeepSeek / Titans）",
        shape: "跳出单变量曲线：用 SiLU(W_g x) 当连续阀门去乘 W_u x（图上取 z=u 的一维切片）。",
        solved: "让激活本身具备内容相关的高阶曲率，成为当今主流 LLM 与 Titans 记忆块的标准配置。",
        limit: "多了一套投影矩阵，在固定字节状态预算下必须相应收窄隐层宽度。",
      },
    },
  },
  {
    id: "relu2",
    tab: "ReLU² · 2021+",
    formula: "max(0, z)²",
    fn: (z) => (z > 0 ? z * z : 0),
    dfn: (z) => (z > 0 ? 2 * z : 0),
    copy: {
      en: {
        subtitle: "Smooth yet strictly locked (Primer / sparse LLMs)",
        shape: "Strictly 0 for z ≤ 0, quadratic ramp for z > 0 — so both f(0) and f'(0) meet smoothly at 0!",
        solved: "Bridges TTT's central tension: keeps hard-zero drawer locks while avoiding ReLU's discontinuous derivative kink.",
        limit: "Quadratic growth scales large activations fast; typically paired with normalization or damping.",
      },
      zh: {
        subtitle: "又硬又滑的“文艺复兴”（Primer / 近年稀疏大模型）",
        shape: "负半轴严格为 0，正半轴按抛物线平方上升——在 0 点连导数 f'(0) 也连续过零！",
        solved: "恰好调和了本文的核心矛盾：既保住 ReLU“负区彻底锁死”的硬稀疏，又磨平了导数跳变。",
        limit: "正半轴呈平方级放大，大步长下更依赖层归一化或权重衰减配合。",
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
    preludeBody: string;
    preludeFormula: string;
    preludeOutro: string;
    leftTitle: string;
    rightTitle: string;
    probeHint: string;
    labels: { shape: string; solved: string; limit: string };
    prev: string;
    next: string;
    starTag: string;
    bridge: string;
  }
> = {
  en: {
    toggleClosed: "[+] detour: why activations exist & their full life (1943 Step → ReLU²)",
    toggleOpen: "[-] hide detour: why activations exist & their full life",
    preludeTitle: "Prelude · Why bother with activation functions at all?",
    preludeBody:
      "Stack 100 linear layers without a nonlinearity and matrix multiplication collapses the whole tower right back into a single flat plane:",
    preludeFormula: "W_L ⋯ W₂ W₁ x  =  (W_L ⋯ W₁) x  =  W_eff x",
    preludeOutro:
      "Composing flat boards only rotates and tilts one board—you can never create a crease. An activation σ(·) is the physical hinge inserted between layers so depth actually buys new folds.",
    leftTitle: "f(z) · surface shape",
    rightTitle: "f'(z) · gradient / write gate",
    probeHint: "hover or drag either plot to probe z",
    labels: {
      shape: "geometry",
      solved: "solved",
      limit: "why next",
    },
    prev: "← prev era",
    next: "next era →",
    starTag: "★ protagonist",
    bridge:
      "In parametric memory, every activation lives a double life: f(z) sculpts the folded recall surface, while f'(z) acts as the gradient gate deciding which rows update on the next token.",
  },
  zh: {
    toggleClosed: "[+] 展开支线：为什么需要激活函数？以及它的一生（1943 阶跃 → ReLU²）",
    toggleOpen: "[-] 收起支线：激活函数的一生",
    preludeTitle: "引子 · 为什么必须要有激活函数？",
    preludeBody:
      "如果没有非线性激活函数，哪怕把线性网络叠到 100 层，矩阵连乘之后依然会瞬间塌缩成一块平坦矩阵：",
    preludeFormula: "W_L ⋯ W₂ W₁ x  =  (W_L ⋯ W₁) x  =  W_eff x",
    preludeOutro:
      "在空间里，平面的线性叠加永远还是一块刚性平面——只能整体倾斜拉伸，永远折不出第二道斜率。激活函数 σ(·) 就是插在层与层之间的那枚物理铰链，有了它，“深度”才能真正长出折痕与曲率。",
    leftTitle: "f(z) · 曲面形状",
    rightTitle: "f'(z) · 梯度 / 写入门控",
    probeHint: "悬停或拖动任意坐标图查看各点导数 z",
    labels: {
      shape: "空间几何",
      solved: "解决了什么",
      limit: "为什么继续演进",
    },
    prev: "← 上一代",
    next: "下一代 →",
    starTag: "★ 主角",
    bridge:
      "放在参数化记忆里，每个激活函数同时扮演两重角色：前向 f(z) 决定记忆曲面怎么折弯，反向 f'(z) 决定下一条 token 写入时哪几格抽屉打开。",
  },
};

const Z_MIN = -3.2;
const Z_MAX = 3.2;
const F_MIN = -1.15;
const F_MAX = 3.4;
const DF_MIN = -0.5;
const DF_MAX = 2.6;

export function ActivationLifeDrawer() {
  const { lang } = useBlogLang();
  const t = COPY[lang];

  const [open, setOpen] = useState<boolean>(false);
  const [eraId, setEraId] = useState<EraId>("step");
  const [probeZ, setProbeZ] = useState<number>(-1.2);

  const eraIndex = ERAS.findIndex((e) => e.id === eraId);
  const active = ERAS[eraIndex >= 0 ? eraIndex : 0];
  const activeCopy = active.copy[lang];

  const W = 560;
  const H = 168;
  const P1 = { x0: 34, x1: 256, y0: 22, y1: 146 };
  const P2 = { x0: 312, x1: 544, y0: 22, y1: 146 };

  const zx = (p: typeof P1, z: number) => p.x0 + ((z - Z_MIN) / (Z_MAX - Z_MIN)) * (p.x1 - p.x0);
  const vy = (p: typeof P1, v: number, vmin: number, vmax: number) => {
    const clamped = Math.max(vmin, Math.min(vmax, v));
    return p.y1 - ((clamped - vmin) / (vmax - vmin)) * (p.y1 - p.y0);
  };

  const zs = Array.from({ length: 65 }, (_, i) => Z_MIN + (i / 64) * (Z_MAX - Z_MIN));

  const buildPath = (p: typeof P1, evalFn: (z: number) => number, vmin: number, vmax: number) =>
    zs
      .map((z, i) => `${i === 0 ? "M" : "L"}${zx(p, z).toFixed(1)},${vy(p, evalFn(z), vmin, vmax).toFixed(1)}`)
      .join(" ");

  const handleSvgPointer = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    const panel = sx < 284 ? P1 : P2;
    const clamped = Math.max(panel.x0, Math.min(panel.x1, sx));
    const z = Z_MIN + ((clamped - panel.x0) / (panel.x1 - panel.x0)) * (Z_MAX - Z_MIN);
    setProbeZ(Math.round(z * 20) / 20);
  };

  const probeF = active.fn(probeZ);
  const probeDF = active.dfn(probeZ);

  return (
    <div className="ttt-detour">
      <button
        type="button"
        className="fold__toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? t.toggleOpen : t.toggleClosed}
      </button>

      {open && (
        <div className="ttt-detour__body">
          <div className="ttt-detour__prelude">
            <p className="ttt-detour__sub">
              <strong>{t.preludeTitle}</strong>
            </p>
            <p>{t.preludeBody}</p>
            <p className="ttt-detour__eq">{t.preludeFormula}</p>
            <p>{t.preludeOutro}</p>
          </div>

          <div className="ttt-detour__tabs" role="tablist" aria-label="Activation eras">
            {ERAS.map((e) => {
              const isSelected = eraId === e.id;
              const cls = [
                "ttt-fig__btn",
                isSelected ? "is-active" : "",
                e.featured ? "ttt-detour__tab--star" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  key={e.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={cls}
                  onClick={() => setEraId(e.id)}
                >
                  {e.featured && <span className="ttt-detour__star-dot" aria-hidden="true" />}
                  {e.tab}
                </button>
              );
            })}
          </div>

          <div className="ttt-fig__stage">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              style={{ display: "block", width: "100%", height: "auto", cursor: "crosshair" }}
              onPointerMove={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
              onClick={(e) => handleSvgPointer(e.clientX, e.currentTarget)}
            >
              <defs>
                <filter id="ttt-swiglu-glow" x="-15%" y="-15%" width="130%" height="130%">
                  <feGaussianBlur stdDeviation="2.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <text x={P1.x0} y="14" fill="#737373" fontSize="10" fontFamily='"IBM Plex Mono", monospace'>
                {t.leftTitle}
              </text>
              <text x={P2.x0} y="14" fill="#737373" fontSize="10" fontFamily='"IBM Plex Mono", monospace'>
                {t.rightTitle}
              </text>

              {[
                { p: P1, vmin: F_MIN, vmax: F_MAX },
                { p: P2, vmin: DF_MIN, vmax: DF_MAX },
              ].map(({ p, vmin, vmax }, idx) => {
                const yZero = vy(p, 0, vmin, vmax);
                const xZero = zx(p, 0);
                return (
                  <g key={idx}>
                    <line x1={p.x0} y1={yZero} x2={p.x1} y2={yZero} stroke="#ececec" strokeWidth="1" />
                    <line x1={xZero} y1={p.y0} x2={xZero} y2={p.y1} stroke="#ececec" strokeWidth="1" />
                    <line
                      x1={zx(p, probeZ)}
                      y1={p.y0}
                      x2={zx(p, probeZ)}
                      y2={p.y1}
                      stroke="#d4d4d4"
                      strokeDasharray="2 2"
                      strokeWidth="1"
                    />
                    <text
                      x={p.x0 - 6}
                      y={yZero + 3}
                      textAnchor="end"
                      fill="#999999"
                      fontSize="9.5"
                      fontFamily='"IBM Plex Mono", monospace'
                    >
                      0
                    </text>
                  </g>
                );
              })}

              {/* 4 canonical ghost curves (Sigmoid, Tanh, ReLU, SiLU) to keep plot legible */}
              {ERAS.filter((e) => e.ghost && e.id !== active.id).map((e) => (
                <g key={e.id}>
                  <path d={buildPath(P1, e.fn, F_MIN, F_MAX)} fill="none" stroke="#e6e6e6" strokeWidth="1.15" />
                  <path d={buildPath(P2, e.dfn, DF_MIN, DF_MAX)} fill="none" stroke="#e6e6e6" strokeWidth="1.15" />
                </g>
              ))}

              {/* Active forward curve (special crisp jump for Step at z=0) */}
              {active.id === "step" ? (
                <g>
                  <line
                    x1={zx(P1, Z_MIN)}
                    y1={vy(P1, 0, F_MIN, F_MAX)}
                    x2={zx(P1, 0)}
                    y2={vy(P1, 0, F_MIN, F_MAX)}
                    stroke="#0c718c"
                    strokeWidth="2.1"
                  />
                  <line
                    x1={zx(P1, 0)}
                    y1={vy(P1, 0, F_MIN, F_MAX)}
                    x2={zx(P1, 0)}
                    y2={vy(P1, 1, F_MIN, F_MAX)}
                    stroke="#0c718c"
                    strokeDasharray="2.5 2.5"
                    strokeWidth="1.3"
                  />
                  <line
                    x1={zx(P1, 0)}
                    y1={vy(P1, 1, F_MIN, F_MAX)}
                    x2={zx(P1, Z_MAX)}
                    y2={vy(P1, 1, F_MIN, F_MAX)}
                    stroke="#0c718c"
                    strokeWidth="2.1"
                  />
                  <path
                    d={buildPath(P2, active.dfn, DF_MIN, DF_MAX)}
                    fill="none"
                    stroke="#c9362b"
                    strokeWidth="2.1"
                  />
                  <line
                    x1={zx(P2, 0)}
                    y1={vy(P2, 0, DF_MIN, DF_MAX)}
                    x2={zx(P2, 0)}
                    y2={P2.y0 + 12}
                    stroke="#c9362b"
                    strokeDasharray="2 2"
                    strokeWidth="1.3"
                  />
                  <text
                    x={zx(P2, 0) + 5}
                    y={P2.y0 + 20}
                    fill="#c9362b"
                    fontSize="9.5"
                    fontFamily='"IBM Plex Mono", monospace'
                  >
                    δ(0)=∞, else 0
                  </text>
                </g>
              ) : (
                <g filter={active.featured ? "url(#ttt-swiglu-glow)" : undefined}>
                  <path
                    d={buildPath(P1, active.fn, F_MIN, F_MAX)}
                    fill="none"
                    stroke="#0c718c"
                    strokeWidth={active.featured ? "2.45" : "2.1"}
                    strokeLinecap="round"
                  />
                  <path
                    d={buildPath(P2, active.dfn, DF_MIN, DF_MAX)}
                    fill="none"
                    stroke="#c9362b"
                    strokeWidth={active.featured ? "2.45" : "2.1"}
                    strokeLinecap="round"
                  />
                </g>
              )}

              <circle
                cx={zx(P1, probeZ)}
                cy={vy(P1, probeF, F_MIN, F_MAX)}
                r="3.6"
                fill="#ffffff"
                stroke="#0c718c"
                strokeWidth="2"
              />
              <circle
                cx={zx(P2, probeZ)}
                cy={vy(P2, probeDF, DF_MIN, DF_MAX)}
                r="3.6"
                fill="#ffffff"
                stroke="#c9362b"
                strokeWidth="2"
              />
            </svg>

            <div className="ttt-fig__readout">
              <span className="ink">{active.formula}</span>
              <span className="muted">z = {probeZ.toFixed(2)}</span>
              <span style={{ color: "#0c718c" }}>f(z) = {probeF.toFixed(3)}</span>
              <span style={{ color: "#c9362b" }}>f'(z) = {probeDF.toFixed(3)}</span>
              <span className="muted" style={{ marginLeft: "auto" }}>
                {t.probeHint}
              </span>
            </div>
          </div>

          <div className="ttt-detour__notes">
            <p className="ttt-detour__sub">
              <strong>
                {active.featured ? (
                  <span className="ttt-detour__mark">{active.tab}</span>
                ) : (
                  active.tab
                )}
              </strong>{" "}
              {active.featured && <span className="ttt-detour__badge">{t.starTag}</span>} —{" "}
              {activeCopy.subtitle}
            </p>
            <dl className="ttt-detour__dl">
              <div>
                <dt>{t.labels.shape}</dt>
                <dd>{activeCopy.shape}</dd>
              </div>
              <div>
                <dt>{t.labels.solved}</dt>
                <dd>{activeCopy.solved}</dd>
              </div>
              <div>
                <dt>{t.labels.limit}</dt>
                <dd>{activeCopy.limit}</dd>
              </div>
            </dl>
            <p className="ttt-detour__bridge">{t.bridge}</p>
          </div>

          <div className="ttt-detour__nav">
            <button
              type="button"
              className="ttt-fig__btn"
              disabled={eraIndex <= 0}
              style={{ opacity: eraIndex <= 0 ? 0.35 : 1 }}
              onClick={() => eraIndex > 0 && setEraId(ERAS[eraIndex - 1].id)}
            >
              {t.prev}
            </button>
            <span className="muted">
              {eraIndex + 1} / {ERAS.length}
            </span>
            <button
              type="button"
              className="ttt-fig__btn ttt-fig__btn--action"
              disabled={eraIndex >= ERAS.length - 1}
              style={{ opacity: eraIndex >= ERAS.length - 1 ? 0.35 : 1 }}
              onClick={() => eraIndex < ERAS.length - 1 && setEraId(ERAS[eraIndex + 1].id)}
            >
              {t.next}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
