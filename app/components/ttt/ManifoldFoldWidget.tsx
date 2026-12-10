import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type ArchId = "linear" | "relu" | "silu" | "swiglu";
type DatasetId = "collinear" | "ring";

interface Pin {
  k1: number;
  k2: number;
  v: number;
  label: string;
}

interface Vec2 {
  x: number;
  y: number;
  depth: number;
}

interface ModelState {
  arch: ArchId;
  step: number;
  wLin: [number, number];
  mwLin: [number, number];
  W1: [number, number][];
  b1: number[];
  Wu: [number, number][];
  bu: number[];
  W2: number[];
  mW1: [number, number][];
  mb1: number[];
  mWu: [number, number][];
  mbu: number[];
  mW2: number[];
}

const HIDDEN = 16;
const TARGET_STEPS = 140;
const PLAY_DURATION_MS = 2800;
const LOGICAL_HEIGHT = 350;
const MESH_HALF = 1.04;
const FLOOR_HALF = 1.1;

function makeDatasets(): Record<DatasetId, Pin[]> {
  const th = 0.55;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const radii = [-0.9, -0.3, 0.3, 0.9];
  const vals = [0.75, -0.7, 0.72, -0.74];
  const collinear: Pin[] = radii.map((r, i) => ({
    k1: r * c,
    k2: r * s,
    v: vals[i],
    label: `k${i + 1}`,
  }));

  const ring: Pin[] = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    return {
      k1: 0.88 * Math.cos(a),
      k2: 0.88 * Math.sin(a),
      v: i % 2 === 0 ? 0.72 : -0.72,
      label: `k${i + 1}`,
    };
  });

  return { collinear, ring };
}

const DATASETS = makeDatasets();

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    stepWord: string;
    arches: Record<ArchId, string>;
    datasets: Record<DatasetId, string>;
    creases: string;
    play: string;
    pause: string;
    replay: string;
    scrubAria: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 2 · folding the surface",
    stepWord: "step",
    arches: {
      linear: "linear",
      relu: "ReLU origami",
      silu: "SiLU membrane",
      swiglu: "SwiGLU",
    },
    datasets: {
      collinear: "collinear wave",
      ring: "alternating ring",
    },
    creases: "creases",
    play: "play",
    pause: "pause",
    replay: "replay fold",
    scrubAria: "Scrub training step",
    caption:
      "Same hidden-layer geometry as TTT-MLP / Titans: ReLU folds sharp creases along w₁ᵀk + b₁ = 0; SiLU bends smoothly; SwiGLU multiplies two projections (SiLU valve × linear signal) to carve steep quadratic valleys cleanly. Drag the scrubber to inspect every fold.",
  },
  zh: {
    figTitle: "图 2 · 折叠记忆曲面",
    stepWord: "步数",
    arches: {
      linear: "线性平板",
      relu: "ReLU 折纸",
      silu: "SiLU 薄膜",
      swiglu: "SwiGLU 门控",
    },
    datasets: {
      collinear: "共线波浪",
      ring: "交错圆环",
    },
    creases: "显示折痕",
    play: "继续",
    pause: "暂停",
    replay: "重放折叠",
    scrubAria: "拖动查看训练步数",
    caption:
      "这正是 TTT-MLP / Titans 的二维切片：地面虚线代表隐藏单元的门控边界 w₁ᵀk + b₁ = 0。ReLU 掰出硬折痕，SiLU 光滑弯折，而 SwiGLU 用“SiLU 阀门 × 线性信号”相乘，能雕出更贴合的高阶凹凸。拖动进度条可逐帧查看。",
  },
};

function siluAndGrad(z: number): [number, number] {
  const clipped = Math.max(-40, Math.min(40, z));
  const sig = 1 / (1 + Math.exp(-clipped));
  const a = z * sig;
  return [a, sig + a * (1 - sig)];
}

function actAndGrad(z: number, arch: "relu" | "silu"): [number, number] {
  if (arch === "relu") {
    return z > 0 ? [z, 1] : [0, 0];
  }
  return siluAndGrad(z);
}

function initModel(arch: ArchId): ModelState {
  const W1: [number, number][] = [];
  const b1: number[] = [];
  const Wu: [number, number][] = [];
  const bu: number[] = [];
  const W2: number[] = [];
  const mW1: [number, number][] = [];
  const mb1: number[] = [];
  const mWu: [number, number][] = [];
  const mbu: number[] = [];
  const mW2: number[] = [];

  const sc = arch === "silu" ? 3.2 : arch === "swiglu" ? 2.6 : 1.8;
  const bScale = arch === "silu" ? 0.95 : arch === "swiglu" ? 0.75 : 0.55;

  for (let j = 0; j < HIDDEN; j++) {
    const th = (j / HIDDEN) * Math.PI * 2 + 0.17;
    const c = Math.cos(th);
    const s = Math.sin(th);
    W1.push([sc * c, sc * s]);
    b1.push(((j % 4) - 1.5) * bScale);
    Wu.push([0.8 * c, 0.8 * s]);
    bu.push(0.35 * (j % 2 === 0 ? 1 : -1));
    W2.push((j % 2 === 0 ? 1 : -1) * (arch === "swiglu" ? 0.06 : 0.05));
    mW1.push([0, 0]);
    mb1.push(0);
    mWu.push([0, 0]);
    mbu.push(0);
    mW2.push(0);
  }
  return {
    arch,
    step: 0,
    wLin: [0, 0],
    mwLin: [0, 0],
    W1,
    b1,
    Wu,
    bu,
    W2,
    mW1,
    mb1,
    mWu,
    mbu,
    mW2,
  };
}

function stepModelOne(m: ModelState, pins: Pin[]) {
  const n = pins.length;
  if (m.arch === "linear") {
    let g0 = 0;
    let g1 = 0;
    for (const p of pins) {
      const err = (m.wLin[0] * p.k1 + m.wLin[1] * p.k2 - p.v) / n;
      g0 += err * p.k1;
      g1 += err * p.k2;
    }
    m.mwLin[0] = 0.72 * m.mwLin[0] + g0;
    m.mwLin[1] = 0.72 * m.mwLin[1] + g1;
    m.wLin[0] -= 0.15 * m.mwLin[0];
    m.wLin[1] -= 0.15 * m.mwLin[1];
    m.step += 1;
    return;
  }

  if (m.arch === "swiglu") {
    const gW1: [number, number][] = Array.from({ length: HIDDEN }, () => [0, 0]);
    const gb1 = new Array<number>(HIDDEN).fill(0);
    const gWu: [number, number][] = Array.from({ length: HIDDEN }, () => [0, 0]);
    const gbu = new Array<number>(HIDDEN).fill(0);
    const gW2 = new Array<number>(HIDDEN).fill(0);

    for (const p of pins) {
      const gA = new Array<number>(HIDDEN);
      const dgA = new Array<number>(HIDDEN);
      const uA = new Array<number>(HIDDEN);
      const actA = new Array<number>(HIDDEN);
      let pred = 0;
      for (let j = 0; j < HIDDEN; j++) {
        const zg = m.W1[j][0] * p.k1 + m.W1[j][1] * p.k2 + m.b1[j];
        [gA[j], dgA[j]] = siluAndGrad(zg);
        uA[j] = m.Wu[j][0] * p.k1 + m.Wu[j][1] * p.k2 + m.bu[j];
        actA[j] = gA[j] * uA[j];
        pred += m.W2[j] * actA[j];
      }
      const err = (pred - p.v) / n;
      for (let j = 0; j < HIDDEN; j++) {
        gW2[j] += err * actA[j];
        const dAct = err * m.W2[j];
        const dZg = dAct * uA[j] * dgA[j];
        const dZu = dAct * gA[j];
        gb1[j] += dZg;
        gW1[j][0] += dZg * p.k1;
        gW1[j][1] += dZg * p.k2;
        gbu[j] += dZu;
        gWu[j][0] += dZu * p.k1;
        gWu[j][1] += dZu * p.k2;
      }
    }

    let normSq = 0;
    for (let j = 0; j < HIDDEN; j++) {
      normSq +=
        gW2[j] * gW2[j] +
        gb1[j] * gb1[j] +
        gW1[j][0] * gW1[j][0] +
        gW1[j][1] * gW1[j][1] +
        gbu[j] * gbu[j] +
        gWu[j][0] * gWu[j][0] +
        gWu[j][1] * gWu[j][1];
    }
    const norm = Math.sqrt(normSq);
    const scale = norm > 4 ? 4 / norm : 1;
    const lr = 0.09;

    for (let j = 0; j < HIDDEN; j++) {
      m.mW2[j] = 0.8 * m.mW2[j] + gW2[j] * scale;
      m.mb1[j] = 0.8 * m.mb1[j] + gb1[j] * scale;
      m.mW1[j][0] = 0.8 * m.mW1[j][0] + gW1[j][0] * scale;
      m.mW1[j][1] = 0.8 * m.mW1[j][1] + gW1[j][1] * scale;
      m.mbu[j] = 0.8 * m.mbu[j] + gbu[j] * scale;
      m.mWu[j][0] = 0.8 * m.mWu[j][0] + gWu[j][0] * scale;
      m.mWu[j][1] = 0.8 * m.mWu[j][1] + gWu[j][1] * scale;

      m.W2[j] -= lr * m.mW2[j];
      m.b1[j] -= lr * m.mb1[j];
      m.W1[j][0] -= lr * m.mW1[j][0];
      m.W1[j][1] -= lr * m.mW1[j][1];
      m.bu[j] -= lr * m.mbu[j];
      m.Wu[j][0] -= lr * m.mWu[j][0];
      m.Wu[j][1] -= lr * m.mWu[j][1];
    }
    m.step += 1;
    return;
  }

  const gW1: [number, number][] = Array.from({ length: HIDDEN }, () => [0, 0]);
  const gb1 = new Array<number>(HIDDEN).fill(0);
  const gW2 = new Array<number>(HIDDEN).fill(0);

  for (const p of pins) {
    const a = new Array<number>(HIDDEN);
    const da = new Array<number>(HIDDEN);
    let pred = 0;
    for (let j = 0; j < HIDDEN; j++) {
      const z = m.W1[j][0] * p.k1 + m.W1[j][1] * p.k2 + m.b1[j];
      [a[j], da[j]] = actAndGrad(z, m.arch);
      pred += m.W2[j] * a[j];
    }
    const err = (pred - p.v) / n;
    for (let j = 0; j < HIDDEN; j++) {
      gW2[j] += err * a[j];
      const dz = err * m.W2[j] * da[j];
      gb1[j] += dz;
      gW1[j][0] += dz * p.k1;
      gW1[j][1] += dz * p.k2;
    }
  }

  let normSq = 0;
  for (let j = 0; j < HIDDEN; j++) {
    normSq += gW2[j] * gW2[j] + gb1[j] * gb1[j] + gW1[j][0] * gW1[j][0] + gW1[j][1] * gW1[j][1];
  }
  const norm = Math.sqrt(normSq);
  const scale = norm > 4 ? 4 / norm : 1;
  const lr = m.arch === "silu" ? 0.11 : 0.08;

  for (let j = 0; j < HIDDEN; j++) {
    m.mW2[j] = 0.8 * m.mW2[j] + gW2[j] * scale;
    m.mb1[j] = 0.8 * m.mb1[j] + gb1[j] * scale;
    m.mW1[j][0] = 0.8 * m.mW1[j][0] + gW1[j][0] * scale;
    m.mW1[j][1] = 0.8 * m.mW1[j][1] + gW1[j][1] * scale;

    m.W2[j] -= lr * m.mW2[j];
    m.b1[j] -= lr * m.mb1[j];
    m.W1[j][0] -= lr * m.mW1[j][0];
    m.W1[j][1] -= lr * m.mW1[j][1];
  }
  m.step += 1;
}

function cloneModel(m: ModelState): ModelState {
  return {
    arch: m.arch,
    step: m.step,
    wLin: [m.wLin[0], m.wLin[1]],
    mwLin: [m.mwLin[0], m.mwLin[1]],
    W1: m.W1.map((row) => [row[0], row[1]]),
    b1: [...m.b1],
    Wu: m.Wu.map((row) => [row[0], row[1]]),
    bu: [...m.bu],
    W2: [...m.W2],
    mW1: m.mW1.map((row) => [row[0], row[1]]),
    mb1: [...m.mb1],
    mWu: m.mWu.map((row) => [row[0], row[1]]),
    mbu: [...m.mbu],
    mW2: [...m.mW2],
  };
}

function buildTrajectory(arch: ArchId, dataset: DatasetId): ModelState[] {
  const pins = DATASETS[dataset];
  const sim = initModel(arch);
  const frames: ModelState[] = [cloneModel(sim)];
  for (let s = 0; s < TARGET_STEPS; s++) {
    stepModelOne(sim, pins);
    frames.push(cloneModel(sim));
  }
  return frames;
}

function evalModel(m: ModelState, k1: number, k2: number): number {
  if (m.arch === "linear") {
    return m.wLin[0] * k1 + m.wLin[1] * k2;
  }
  if (m.arch === "swiglu") {
    let pred = 0;
    for (let j = 0; j < HIDDEN; j++) {
      const zg = m.W1[j][0] * k1 + m.W1[j][1] * k2 + m.b1[j];
      const g = siluAndGrad(zg)[0];
      const u = m.Wu[j][0] * k1 + m.Wu[j][1] * k2 + m.bu[j];
      pred += m.W2[j] * g * u;
    }
    return pred;
  }
  let pred = 0;
  for (let j = 0; j < HIDDEN; j++) {
    const z = m.W1[j][0] * k1 + m.W1[j][1] * k2 + m.b1[j];
    pred += m.W2[j] * actAndGrad(z, m.arch)[0];
  }
  return pred;
}

function computeMse(m: ModelState, pins: Pin[]): number {
  if (pins.length === 0) return 0;
  let sum = 0;
  for (const p of pins) {
    const err = evalModel(m, p.k1, p.k2) - p.v;
    sum += err * err;
  }
  return sum / pins.length;
}

function clipLineToSquare(
  w1: number,
  w2: number,
  b: number,
  half: number,
): [[number, number], [number, number]] | null {
  const pts: [number, number][] = [];
  const eps = 1e-8;
  if (Math.abs(w2) > eps) {
    for (const x of [-half, half]) {
      const y = -(w1 * x + b) / w2;
      if (y >= -half - 1e-6 && y <= half + 1e-6) pts.push([x, Math.max(-half, Math.min(half, y))]);
    }
  }
  if (Math.abs(w1) > eps) {
    for (const y of [-half, half]) {
      const x = -(w2 * y + b) / w1;
      if (x >= -half - 1e-6 && x <= half + 1e-6) pts.push([Math.max(-half, Math.min(half, x)), y]);
    }
  }
  const unique: [number, number][] = [];
  for (const pt of pts) {
    if (!unique.some((u) => Math.hypot(u[0] - pt[0], u[1] - pt[1]) < 1e-4)) {
      unique.push(pt);
    }
  }
  if (unique.length < 2) return null;
  return [unique[0], unique[1]];
}

function projectPoint(
  k1: number,
  k2: number,
  z: number,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number,
): Vec2 {
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cpitch = Math.cos(pitch);
  const spitch = Math.sin(pitch);

  const xr = k1 * cyaw - k2 * syaw;
  const yr = k1 * syaw + k2 * cyaw;
  const yScreen = yr * spitch - z * cpitch;
  const depth = yr * cpitch + z * spitch;
  const persp = 1 / (1 + depth * 0.08);
  return {
    x: cx + xr * scale * persp,
    y: cy + yScreen * scale * persp,
    depth,
  };
}

export function ManifoldFoldWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];

  const [arch, setArch] = useState<ArchId>("relu");
  const [dataset, setDataset] = useState<DatasetId>("collinear");
  const [showCreases, setShowCreases] = useState<boolean>(true);
  const [stepIdx, setStepIdx] = useState<number>(TARGET_STEPS);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [camera, setCamera] = useState<{ yaw: number; pitch: number }>({
    yaw: -0.62,
    pitch: 0.5,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(600);
  const animRef = useRef<number | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  } | null>(null);

  const snapshots = useMemo(() => buildTrajectory(arch, dataset), [arch, dataset]);
  const safeIdx = Number.isFinite(stepIdx)
    ? Math.max(0, Math.min(stepIdx, snapshots.length - 1))
    : snapshots.length - 1;
  const model = snapshots[safeIdx] ?? snapshots[0];
  const pins = DATASETS[dataset];

  const stopAnim = useCallback(() => {
    if (animRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const startPlaybackFrom = useCallback((startStep: number) => {
    if (animRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || typeof requestAnimationFrame === "undefined") {
      setStepIdx(TARGET_STEPS);
      setIsPlaying(false);
      return;
    }

    const fromStep = startStep >= TARGET_STEPS ? 0 : startStep;
    const pStart = Math.pow(fromStep / TARGET_STEPS, 1 / 1.9);
    const startTime = performance.now() - pStart * PLAY_DURATION_MS;
    setStepIdx(fromStep);
    setIsPlaying(true);

    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - startTime) / PLAY_DURATION_MS));
      const nextStep = Math.max(
        0,
        Math.min(TARGET_STEPS, Math.round(TARGET_STEPS * Math.pow(p, 1.9))),
      );
      setStepIdx(nextStep);
      if (p < 1) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        setStepIdx(TARGET_STEPS);
        setIsPlaying(false);
        animRef.current = null;
      }
    };
    animRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (animRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    setStageWidth(el.clientWidth || 600);
    const ro = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next && next > 0) setStageWidth(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleSelectArch = (nextArch: ArchId) => {
    setArch(nextArch);
    startPlaybackFrom(0);
  };

  const handleSelectDataset = (nextDs: DatasetId) => {
    setDataset(nextDs);
    startPlaybackFrom(0);
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      stopAnim();
    } else {
      startPlaybackFrom(stepIdx >= TARGET_STEPS ? 0 : stepIdx);
    }
  };

  const handleReplay = () => {
    startPlaybackFrom(0);
  };

  const handleScrub = (nextStep: number) => {
    stopAnim();
    setStepIdx(nextStep);
  };

  const mse = useMemo(() => computeMse(model, pins), [model, pins]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2.5) : 1;
    const width = Math.max(280, Math.round(stageWidth));
    const height = LOGICAL_HEIGHT;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.56;
    const scale = Math.min(width * 0.25, 145);
    const proj = (k1: number, k2: number, z: number) =>
      projectPoint(k1, k2, z, camera.yaw, camera.pitch, cx, cy, scale);

    ctx.strokeStyle = "#f0f0f0";
    ctx.lineWidth = 1;
    for (const g of [-1.0, -0.5, 0, 0.5, 1.0]) {
      const a1 = proj(g, -FLOOR_HALF, 0);
      const a2 = proj(g, FLOOR_HALF, 0);
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.stroke();

      const b1 = proj(-FLOOR_HALF, g, 0);
      const b2 = proj(FLOOR_HALF, g, 0);
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.stroke();
    }

    const fc = [
      proj(-FLOOR_HALF, -FLOOR_HALF, 0),
      proj(FLOOR_HALF, -FLOOR_HALF, 0),
      proj(FLOOR_HALF, FLOOR_HALF, 0),
      proj(-FLOOR_HALF, FLOOR_HALF, 0),
    ];
    ctx.strokeStyle = "#e6e6e6";
    ctx.beginPath();
    ctx.moveTo(fc[0].x, fc[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(fc[i].x, fc[i].y);
    ctx.closePath();
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "#dcdcdc";
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const th = (i / 48) * Math.PI * 2;
      const pt = proj(Math.cos(th), Math.sin(th), 0);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    ctx.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = "#8a8a8a";
    const lbl1 = proj(FLOOR_HALF + 0.12, 0, 0);
    const lbl2 = proj(0, FLOOR_HALF + 0.12, 0);
    ctx.fillText("k₁", lbl1.x - 6, lbl1.y + 4);
    ctx.fillText("k₂", lbl2.x - 6, lbl2.y + 4);

    if (showCreases && model.arch !== "linear") {
      const ranked = Array.from({ length: HIDDEN }, (_, j) => {
        const wNorm = Math.hypot(model.W1[j][0], model.W1[j][1]);
        const strength = Math.abs(model.W2[j]) * wNorm;
        return { j, strength };
      })
        .sort((a, b) => b.strength - a.strength)
        .slice(0, 8);

      const maxStrength = Math.max(1e-6, ranked[0]?.strength ?? 1);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.1;
      for (const { j, strength } of ranked) {
        const seg = clipLineToSquare(model.W1[j][0], model.W1[j][1], model.b1[j], MESH_HALF);
        if (!seg) continue;
        const pA = proj(seg[0][0], seg[0][1], 0);
        const pB = proj(seg[1][0], seg[1][1], 0);
        const alpha = 0.14 + 0.42 * (strength / maxStrength);
        ctx.strokeStyle =
          model.arch === "relu"
            ? `rgba(184, 116, 0, ${alpha.toFixed(2)})`
            : model.arch === "swiglu"
              ? `rgba(12, 113, 140, ${alpha.toFixed(2)})`
              : `rgba(115, 115, 115, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const G = 18;
    const gridPts: Vec2[][] = [];
    const gridZ: number[][] = [];
    for (let i = 0; i <= G; i++) {
      const k1 = -MESH_HALF + (i / G) * (2 * MESH_HALF);
      const rowPts: Vec2[] = [];
      const rowZ: number[] = [];
      for (let j = 0; j <= G; j++) {
        const k2 = -MESH_HALF + (j / G) * (2 * MESH_HALF);
        const rawZ = evalModel(model, k1, k2);
        const z = Math.max(-1.08, Math.min(1.08, rawZ));
        rowZ.push(z);
        rowPts.push(proj(k1, k2, z));
      }
      gridPts.push(rowPts);
      gridZ.push(rowZ);
    }

    const quads: { c: Vec2[]; avgZ: number; depth: number }[] = [];
    for (let i = 0; i < G; i++) {
      for (let j = 0; j < G; j++) {
        const p00 = gridPts[i][j];
        const p10 = gridPts[i + 1][j];
        const p11 = gridPts[i + 1][j + 1];
        const p01 = gridPts[i][j + 1];
        const avgZ = (gridZ[i][j] + gridZ[i + 1][j] + gridZ[i + 1][j + 1] + gridZ[i][j + 1]) * 0.25;
        const depth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
        quads.push({ c: [p00, p10, p11, p01], avgZ, depth });
      }
    }
    quads.sort((a, b) => b.depth - a.depth);

    for (const q of quads) {
      ctx.beginPath();
      ctx.moveTo(q.c[0].x, q.c[0].y);
      ctx.lineTo(q.c[1].x, q.c[1].y);
      ctx.lineTo(q.c[2].x, q.c[2].y);
      ctx.lineTo(q.c[3].x, q.c[3].y);
      ctx.closePath();

      const mag = Math.min(1, Math.abs(q.avgZ) / 0.9);
      if (q.avgZ >= 0) {
        ctx.fillStyle = `rgba(12, 113, 140, ${(0.04 + 0.16 * mag).toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(184, 116, 0, ${(0.04 + 0.14 * mag).toFixed(3)})`;
      }
      ctx.fill();
      ctx.strokeStyle = "rgba(12, 113, 140, 0.23)";
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }

    ctx.strokeStyle = "#0c718c";
    ctx.lineWidth = model.arch === "swiglu" ? 1.5 : 1.25;
    const drawEdge = (pts: Vec2[]) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let idx = 1; idx < pts.length; idx++) ctx.lineTo(pts[idx].x, pts[idx].y);
      ctx.stroke();
    };
    drawEdge(gridPts[0]);
    drawEdge(gridPts[G]);
    drawEdge(gridPts.map((r) => r[0]));
    drawEdge(gridPts.map((r) => r[G]));

    const pinItems = pins
      .map((pin) => {
        const vHat = evalModel(model, pin.k1, pin.k2);
        return {
          pin,
          vHat,
          floorPt: proj(pin.k1, pin.k2, 0),
          surfPt: proj(pin.k1, pin.k2, Math.max(-1.08, Math.min(1.08, vHat))),
          targetPt: proj(pin.k1, pin.k2, pin.v),
        };
      })
      .sort((a, b) => b.floorPt.depth - a.floorPt.depth);

    for (const item of pinItems) {
      const { pin, vHat, floorPt, surfPt, targetPt } = item;
      const err = Math.abs(pin.v - vHat);

      ctx.strokeStyle = "#c8c8c8";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(floorPt.x, floorPt.y);
      ctx.lineTo(targetPt.x, targetPt.y);
      ctx.stroke();

      ctx.fillStyle = "#b8b8b8";
      ctx.beginPath();
      ctx.arc(floorPt.x, floorPt.y, 2.1, 0, Math.PI * 2);
      ctx.fill();

      if (err > 0.025) {
        ctx.strokeStyle = "#c9362b";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(surfPt.x, surfPt.y);
        ctx.lineTo(targetPt.x, targetPt.y);
        ctx.stroke();
      }

      ctx.fillStyle = err <= 0.025 ? "#0c718c" : "#ffffff";
      ctx.strokeStyle = "#0c718c";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(surfPt.x, surfPt.y, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#111111";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(targetPt.x, targetPt.y, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '500 10.5px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = "#111111";
      const labelY = targetPt.y <= floorPt.y ? targetPt.y - 9 : targetPt.y + 15;
      ctx.fillText(pin.label, targetPt.x + 7, labelY);
    }

    ctx.restore();
  }, [model, pins, showCreases, camera, stageWidth]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startYaw: camera.yaw,
      startPitch: camera.pitch,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setCamera({
      yaw: drag.startYaw + (e.clientX - drag.startX) * 0.008,
      pitch: Math.max(0.18, Math.min(1.08, drag.startPitch + (e.clientY - drag.startY) * 0.006)),
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const mseGood = mse < 0.02;

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span style={{ color: mseGood ? "#0c718c" : "#c9362b" }}>MSE {mse.toFixed(3)}</span>
          <span className="muted">
            {t.stepWord} {model.step} / {TARGET_STEPS}
          </span>
        </span>
      </div>

      <div ref={stageRef} className="ttt-fig__stage">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{
            display: "block",
            width: "100%",
            height: `${LOGICAL_HEIGHT}px`,
            touchAction: "none",
            cursor: "grab",
          }}
        />
      </div>

      <div className="ttt-fig__scrub">
        <button
          type="button"
          className="ttt-fig__btn ttt-fig__btn--action"
          onClick={handlePlayPause}
        >
          {isPlaying ? t.pause : t.play}
        </button>
        <input
          type="range"
          min={0}
          max={TARGET_STEPS}
          value={stepIdx}
          aria-label={t.scrubAria}
          className="ttt-fig__range"
          onChange={(e) => handleScrub(Number(e.target.value))}
        />
        <button type="button" className="ttt-fig__btn" onClick={handleReplay}>
          {t.replay}
        </button>
      </div>

      <div className="ttt-fig__bar">
        <div className="ttt-fig__group" role="group" aria-label="Surface family">
          {(["linear", "relu", "silu", "swiglu"] as ArchId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={arch === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={arch === id}
              onClick={() => handleSelectArch(id)}
            >
              {t.arches[id]}
            </button>
          ))}
        </div>

        <div className="ttt-fig__group">
          {(["collinear", "ring"] as DatasetId[]).map((ds) => (
            <button
              key={ds}
              type="button"
              className={dataset === ds ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={dataset === ds}
              onClick={() => handleSelectDataset(ds)}
            >
              {t.datasets[ds]}
            </button>
          ))}
          {arch !== "linear" && (
            <button
              type="button"
              className={showCreases ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={showCreases}
              onClick={() => setShowCreases((v) => !v)}
            >
              {t.creases}
            </button>
          )}
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
