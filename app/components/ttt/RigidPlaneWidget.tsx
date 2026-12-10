import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type PresetId = "orthogonal" | "three" | "collinear";

interface Pin {
  id: number;
  k1: number;
  k2: number;
  v: number;
  label: string;
}

type Weights = [number, number];

interface Vec2 {
  x: number;
  y: number;
  depth: number;
}

const PRESETS: Record<PresetId, { pins: Pin[]; initialW?: Weights }> = {
  orthogonal: {
    pins: [
      { id: 1, k1: 0.95, k2: 0.0, v: 0.78, label: "k₁" },
      { id: 2, k1: 0.0, k2: 0.95, v: -0.62, label: "k₂" },
    ],
  },
  three: {
    pins: [
      { id: 1, k1: 0.95, k2: 0.0, v: 0.78, label: "k₁" },
      { id: 2, k1: 0.0, k2: 0.95, v: -0.62, label: "k₂" },
      { id: 3, k1: 0.67, k2: 0.67, v: -0.78, label: "k₃" },
    ],
  },
  collinear: {
    pins: [
      { id: 1, k1: 0.82, k2: 0.5, v: 0.72, label: "k₁" },
      { id: 2, k1: -0.82, k2: -0.5, v: 0.72, label: "k₂" },
    ],
    initialW: [0.58, 0.35],
  },
};

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    pivot: string;
    presets: Record<PresetId, string>;
    presetsAria: string;
    stepPrefix: string;
    bestFit: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 1 · rigid linear plane  v = wᵀk",
    pivot: "pivot (0,0,0)",
    presets: {
      orthogonal: "2 orthogonal",
      three: "+ 3rd pin",
      collinear: "collinear",
    },
    presetsAria: "Pin configuration presets",
    stepPrefix: "Δ-step",
    bestFit: "best flat fit",
    caption:
      "Drag any pin vertically to pull its target value, or drag the floor to orbit. A single Delta-Rule write tilts the entire board around the origin — grabbing the selected pin while pulling older memories off the surface.",
  },
  zh: {
    figTitle: "图 1 · 刚性线性平面  v = wᵀk",
    pivot: "原点支点 (0,0,0)",
    presets: {
      orthogonal: "2 个正交键",
      three: "+ 第 3 根标杆",
      collinear: "共线相关键",
    },
    presetsAria: "标杆分布预设",
    stepPrefix: "单步更新",
    bestFit: "最优平面拟合",
    caption:
      "上下拖动任意标杆可改变目标高度，拖动地面可旋转视角。每执行一次 Delta Rule 写入，整块刚性板都会绕原点整体倾斜——去贴近新标杆的同时，把旧记忆翘离平面。",
  },
};

const DELTA_ETA = 0.75;
const LOGICAL_HEIGHT = 340;
const MESH_HALF = 1.05;
const FLOOR_HALF = 1.1;

function bestFlatFit(pins: Pin[]): Weights {
  // Exact 2x2 closed-form Ridge/OLS: (K^T K + 1e-6 I)^-1 K^T v
  let a = 1e-6;
  let b = 0;
  let d = 1e-6;
  let rhs1 = 0;
  let rhs2 = 0;
  for (const p of pins) {
    a += p.k1 * p.k1;
    b += p.k1 * p.k2;
    d += p.k2 * p.k2;
    rhs1 += p.k1 * p.v;
    rhs2 += p.k2 * p.v;
  }
  const det = a * d - b * b;
  if (Math.abs(det) < 1e-12) return [0, 0];
  return [(d * rhs1 - b * rhs2) / det, (-b * rhs1 + a * rhs2) / det];
}

function deltaStep(w: Weights, pin: Pin, eta = DELTA_ETA): Weights {
  const pred = w[0] * pin.k1 + w[1] * pin.k2;
  const err = pred - pin.v;
  return [w[0] - eta * err * pin.k1, w[1] - eta * err * pin.k2];
}

function computeMse(pins: Pin[], w: Weights): number {
  if (pins.length === 0) return 0;
  let sum = 0;
  for (const p of pins) {
    const err = w[0] * p.k1 + w[1] * p.k2 - p.v;
    sum += err * err;
  }
  return sum / pins.length;
}

function clonePins(pins: Pin[]): Pin[] {
  return pins.map((p) => ({ ...p }));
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

  // Rotate around vertical z-axis by yaw (k1 right-ish, k2 depth-ish)
  const xr = k1 * cyaw - k2 * syaw;
  const yr = k1 * syaw + k2 * cyaw;

  // Pitch camera down toward the floor
  const yScreen = yr * spitch - z * cpitch;
  const depth = yr * cpitch + z * spitch;

  // Mild perspective foreshortening without distorting lengths
  const persp = 1 / (1 + depth * 0.08);
  return {
    x: cx + xr * scale * persp,
    y: cy + yScreen * scale * persp,
    depth,
  };
}

export function RigidPlaneWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];
  const [preset, setPreset] = useState<PresetId>("orthogonal");
  const [pins, setPins] = useState<Pin[]>(() => clonePins(PRESETS.orthogonal.pins));
  const [w, setW] = useState<Weights>(() => bestFlatFit(PRESETS.orthogonal.pins));
  const [activePinIndex, setActivePinIndex] = useState<number>(1);
  const [hoveredPinIndex, setHoveredPinIndex] = useState<number | null>(null);
  const [camera, setCamera] = useState<{ yaw: number; pitch: number }>({
    yaw: -0.62,
    pitch: 0.48,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(600);

  const wRef = useRef<Weights>(w);
  wRef.current = w;
  const animRef = useRef<number | null>(null);
  const dragRef = useRef<
    | { mode: "pin"; pinIndex: number; startY: number; startV: number }
    | { mode: "orbit"; startX: number; startY: number; startYaw: number; startPitch: number }
    | null
  >(null);

  const cancelAnim = useCallback(() => {
    if (animRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  const animateWTo = useCallback(
    (target: Weights) => {
      cancelAnim();
      const reduceMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion || typeof requestAnimationFrame === "undefined") {
        setW(target);
        return;
      }
      const from = wRef.current;
      const startTime = performance.now();
      const duration = 280;
      const tick = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - startTime) / duration));
        // Cubic ease-out
        const e = 1 - (1 - t) * (1 - t) * (1 - t);
        setW([from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e]);
        if (t < 1) {
          animRef.current = requestAnimationFrame(tick);
        } else {
          animRef.current = null;
        }
      };
      animRef.current = requestAnimationFrame(tick);
    },
    [cancelAnim],
  );

  useEffect(() => cancelAnim, [cancelAnim]);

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

  const selectPreset = useCallback(
    (id: PresetId) => {
      const cfg = PRESETS[id];
      const nextPins = clonePins(cfg.pins);
      setPreset(id);
      setPins(nextPins);
      setActivePinIndex(nextPins.length - 1);
      const targetW = cfg.initialW ? ([...cfg.initialW] as Weights) : bestFlatFit(nextPins);
      animateWTo(targetW);
    },
    [animateWTo],
  );

  const safeActiveIdx = Math.min(activePinIndex, Math.max(0, pins.length - 1));
  const activePin = pins[safeActiveIdx];

  const handleDeltaStep = useCallback(() => {
    if (!activePin) return;
    animateWTo(deltaStep(wRef.current, activePin));
  }, [activePin, animateWTo]);

  const handleBestFit = useCallback(() => {
    animateWTo(bestFlatFit(pins));
  }, [pins, animateWTo]);

  const mse = useMemo(() => computeMse(pins, w), [pins, w]);

  // Draw scene onto crisp DPR canvas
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
    const cy = height * 0.55;
    const scale = Math.min(width * 0.255, 148);
    const proj = (k1: number, k2: number, z: number) =>
      projectPoint(k1, k2, z, camera.yaw, camera.pitch, cx, cy, scale);

    // 1. Floor grid at z = 0
    ctx.strokeStyle = "#f0f0f0";
    ctx.lineWidth = 1;
    const gridSteps = [-1.0, -0.5, 0, 0.5, 1.0];
    for (const g of gridSteps) {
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

    // Floor border
    const fc = [
      proj(-FLOOR_HALF, -FLOOR_HALF, 0),
      proj(FLOOR_HALF, -FLOOR_HALF, 0),
      proj(FLOOR_HALF, FLOOR_HALF, 0),
      proj(-FLOOR_HALF, FLOOR_HALF, 0),
    ];
    ctx.strokeStyle = "#e6e6e6";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fc[0].x, fc[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(fc[i].x, fc[i].y);
    ctx.closePath();
    ctx.stroke();

    // Unit circle ||k|| = 1 on floor
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "#dcdcdc";
    ctx.beginPath();
    const circlePts = 48;
    for (let i = 0; i <= circlePts; i++) {
      const theta = (i / circlePts) * Math.PI * 2;
      const pt = proj(Math.cos(theta), Math.sin(theta), 0);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    // Axis ticks & labels
    const ax1Neg = proj(-FLOOR_HALF, 0, 0);
    const ax1Pos = proj(FLOOR_HALF, 0, 0);
    const ax2Neg = proj(0, -FLOOR_HALF, 0);
    const ax2Pos = proj(0, FLOOR_HALF, 0);
    ctx.strokeStyle = "#d4d4d4";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax1Neg.x, ax1Neg.y);
    ctx.lineTo(ax1Pos.x, ax1Pos.y);
    ctx.moveTo(ax2Neg.x, ax2Neg.y);
    ctx.lineTo(ax2Pos.x, ax2Pos.y);
    ctx.stroke();

    ctx.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = "#8a8a8a";
    const lbl1 = proj(FLOOR_HALF + 0.12, 0, 0);
    const lbl2 = proj(0, FLOOR_HALF + 0.12, 0);
    ctx.fillText("k₁", lbl1.x - 6, lbl1.y + 4);
    ctx.fillText("k₂", lbl2.x - 6, lbl2.y + 4);

    // 2. Rigid linear board z = w1*k1 + w2*k2 (8x8 depth-sorted cells)
    const cells: { corners: Vec2[]; depth: number }[] = [];
    const N = 8;
    for (let i = 0; i < N; i++) {
      const x0 = -MESH_HALF + (i / N) * (2 * MESH_HALF);
      const x1 = -MESH_HALF + ((i + 1) / N) * (2 * MESH_HALF);
      for (let j = 0; j < N; j++) {
        const y0 = -MESH_HALF + (j / N) * (2 * MESH_HALF);
        const y1 = -MESH_HALF + ((j + 1) / N) * (2 * MESH_HALF);
        const pts = [
          proj(x0, y0, w[0] * x0 + w[1] * y0),
          proj(x1, y0, w[0] * x1 + w[1] * y0),
          proj(x1, y1, w[0] * x1 + w[1] * y1),
          proj(x0, y1, w[0] * x0 + w[1] * y1),
        ];
        const depth = (pts[0].depth + pts[1].depth + pts[2].depth + pts[3].depth) * 0.25;
        cells.push({ corners: pts, depth });
      }
    }
    cells.sort((a, b) => b.depth - a.depth);

    for (const c of cells) {
      ctx.beginPath();
      ctx.moveTo(c.corners[0].x, c.corners[0].y);
      ctx.lineTo(c.corners[1].x, c.corners[1].y);
      ctx.lineTo(c.corners[2].x, c.corners[2].y);
      ctx.lineTo(c.corners[3].x, c.corners[3].y);
      ctx.closePath();
      ctx.fillStyle = "rgba(12, 113, 140, 0.07)";
      ctx.fill();
      ctx.strokeStyle = "rgba(12, 113, 140, 0.19)";
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }

    // Crisp outer rim of the rigid board
    const bc = [
      proj(-MESH_HALF, -MESH_HALF, w[0] * -MESH_HALF + w[1] * -MESH_HALF),
      proj(MESH_HALF, -MESH_HALF, w[0] * MESH_HALF + w[1] * -MESH_HALF),
      proj(MESH_HALF, MESH_HALF, w[0] * MESH_HALF + w[1] * MESH_HALF),
      proj(-MESH_HALF, MESH_HALF, w[0] * -MESH_HALF + w[1] * MESH_HALF),
    ];
    ctx.strokeStyle = "#0c718c";
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(bc[0].x, bc[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(bc[i].x, bc[i].y);
    ctx.closePath();
    ctx.stroke();

    // 3. Origin pivot (0, 0, 0)
    const origin = proj(0, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '10.5px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = "#737373";
    ctx.fillText(t.pivot, origin.x + 7, origin.y + 3);

    // 4. Depth-sorted pins
    const pinDrawList = pins
      .map((pin, idx) => {
        const vHat = w[0] * pin.k1 + w[1] * pin.k2;
        const floorPt = proj(pin.k1, pin.k2, 0);
        const planePt = proj(pin.k1, pin.k2, vHat);
        const targetPt = proj(pin.k1, pin.k2, pin.v);
        return { pin, idx, vHat, floorPt, planePt, targetPt };
      })
      .sort((a, b) => b.floorPt.depth - a.floorPt.depth);

    for (const item of pinDrawList) {
      const { pin, idx, vHat, floorPt, planePt, targetPt } = item;
      const err = Math.abs(pin.v - vHat);
      const isSelected = idx === safeActiveIdx;
      const isHovered = idx === hoveredPinIndex;

      // Vertical pin stem from floor to target
      ctx.strokeStyle = "#c8c8c8";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(floorPt.x, floorPt.y);
      ctx.lineTo(targetPt.x, targetPt.y);
      ctx.stroke();

      // Floor foot dot
      ctx.fillStyle = "#b8b8b8";
      ctx.beginPath();
      ctx.arc(floorPt.x, floorPt.y, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Vermilion residual gap between rigid board v_hat and target pin v
      if (err > 0.02) {
        ctx.strokeStyle = "#c9362b";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(planePt.x, planePt.y);
        ctx.lineTo(targetPt.x, targetPt.y);
        ctx.stroke();
      }

      // Teal board contact ring at (k1, k2, v_hat)
      ctx.fillStyle = err <= 0.02 ? "#0c718c" : "#ffffff";
      ctx.strokeStyle = "#0c718c";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(planePt.x, planePt.y, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pin head at (k1, k2, v)
      const radius = isHovered ? 7 : isSelected ? 6 : 5;
      if (isSelected) {
        ctx.strokeStyle = "rgba(17, 17, 17, 0.25)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(targetPt.x, targetPt.y, radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#111111";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(targetPt.x, targetPt.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pin label
      ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = "#111111";
      const labelY = targetPt.y <= planePt.y ? targetPt.y - 10 : targetPt.y + 16;
      ctx.fillText(pin.label, targetPt.x + 8, labelY);
    }

    ctx.restore();
  }, [pins, w, camera, stageWidth, safeActiveIdx, hoveredPinIndex, t.pivot]);

  const hitTestPin = useCallback(
    (clientX: number, clientY: number): number | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const cx = rect.width * 0.5;
      const cy = LOGICAL_HEIGHT * 0.55;
      const scale = Math.min(rect.width * 0.255, 148);

      let bestIdx: number | null = null;
      let bestDist = 20;
      pins.forEach((pin, idx) => {
        const pt = projectPoint(pin.k1, pin.k2, pin.v, camera.yaw, camera.pitch, cx, cy, scale);
        const dist = Math.hypot(pt.x - px, pt.y - py);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      return bestIdx;
    },
    [pins, camera],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const idx = hitTestPin(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (idx !== null) {
      cancelAnim();
      setActivePinIndex(idx);
      dragRef.current = {
        mode: "pin",
        pinIndex: idx,
        startY: e.clientY,
        startV: pins[idx].v,
      };
    } else {
      dragRef.current = {
        mode: "orbit",
        startX: e.clientX,
        startY: e.clientY,
        startYaw: camera.yaw,
        startPitch: camera.pitch,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      setHoveredPinIndex(hitTestPin(e.clientX, e.clientY));
      return;
    }
    if (drag.mode === "pin") {
      const scale = Math.min(stageWidth * 0.255, 148);
      const cpitch = Math.max(0.25, Math.cos(camera.pitch));
      const dv = -(e.clientY - drag.startY) / (scale * cpitch);
      const clampedV = Math.max(-0.92, Math.min(0.92, drag.startV + dv));
      setPins((prev) =>
        prev.map((p, i) => (i === drag.pinIndex ? { ...p, v: clampedV } : p)),
      );
    } else {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setCamera({
        yaw: drag.startYaw + dx * 0.008,
        pitch: Math.max(0.18, Math.min(1.05, drag.startPitch + dy * 0.006)),
      });
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const mseGood = mse < 0.01;

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <span className="ttt-fig__metrics">
          <span style={{ color: mseGood ? "#0c718c" : "#c9362b" }}>
            MSE {mse.toFixed(3)}
          </span>
          <span className="muted">
            w = [{w[0].toFixed(2)}, {w[1].toFixed(2)}]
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
          onPointerLeave={() => {
            if (!dragRef.current) setHoveredPinIndex(null);
          }}
          style={{
            display: "block",
            width: "100%",
            height: `${LOGICAL_HEIGHT}px`,
            touchAction: "none",
            cursor: hoveredPinIndex !== null ? "ns-resize" : "grab",
          }}
        />
      </div>

      <div className="ttt-fig__bar">
        <div className="ttt-fig__group" role="group" aria-label={t.presetsAria}>
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={preset === id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              onClick={() => selectPreset(id)}
            >
              {t.presets[id]}
            </button>
          ))}
        </div>
        <div className="ttt-fig__group">
          <button
            type="button"
            className="ttt-fig__btn ttt-fig__btn--action"
            onClick={handleDeltaStep}
          >
            {t.stepPrefix} {activePin?.label ?? "k"}
          </button>
          <button type="button" className="ttt-fig__btn" onClick={handleBestFit}>
            {t.bestFit}
          </button>
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
