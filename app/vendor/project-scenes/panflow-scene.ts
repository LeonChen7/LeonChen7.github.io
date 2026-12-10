export type PanflowActIndex = 0 | 1 | 2 | 3 | 4;

export interface PanflowFrameState {
  act: PanflowActIndex;
  progress: number;
  caption: string;
}

export interface PanflowSceneCallbacks {
  onActChange: (act: PanflowActIndex) => void;
  onFrame: (frame: PanflowFrameState) => void;
}

export interface PanflowSceneController {
  setAct: (act: PanflowActIndex) => void;
  setPlaying: (playing: boolean) => void;
  replay: () => void;
  triggerChaos: () => void;
  dispose: () => void;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 760;
const ACT_START_TIMES: [number, number, number, number, number] = [0, 10.5, 22.5, 40.0, 58.0];
const TOTAL_DURATION = 65.0;

const FONT_SANS = '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif';
const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace';

// Arctic Observatory & Gold-Panning Refinery palette
const C_NAVY = "#102438";
const C_SLATE = "#4b6178";
const C_MUTED = "#72879d";
const C_RULE = "#c9d6e3";
const C_PAPER = "#ffffff";
const C_TINT = "#edf3f9";
const C_ICE = "#0c718c";
const C_ICE_BG = "#e0f2f7";
const C_EMERALD = "#167c5a";
const C_EMERALD_BG = "#e1f3ec";
const C_GOLD = "#c97b10";
const C_GOLD_LIGHT = "#f7df9c";
const C_GOLD_BG = "#fcf2dc";
const C_RED = "#c7342b";
const C_RED_BG = "#fce8e6";
const C_INDIGO = "#3d52c7";
const C_INDIGO_BG = "#ebeeff";

function actFromTime(t: number): PanflowActIndex {
  if (t < ACT_START_TIMES[1]) return 0;
  if (t < ACT_START_TIMES[2]) return 1;
  if (t < ACT_START_TIMES[3]) return 2;
  if (t < ACT_START_TIMES[4]) return 3;
  return 4;
}

function captionForTime(t: number): string {
  if (t < 5.4) {
    return "Above the waterline: HTTP 200 OK · Below: hidden tool crashes & retry loops invisible to logs";
  }
  if (t < 10.5) {
    return "One user query triggers 2 hidden failures and 5× token burn beneath the surface";
  }
  if (t < 16.0) {
    return "Mechanical sluice sifts Kafka spans: fusing dupes, recovering 45m late spans & storing Iceberg blocks";
  }
  if (t < 22.5) {
    return "Chaos drill · Poison & expired spans divert to Quarantine and trip the 5.0% dbt circuit breaker";
  }
  if (t < 30.2) {
    return "A prompt edit at Day 5 midnight spikes tool errors +18% while HTTP still reports 200 OK";
  }
  if (t < 40.0) {
    return "Zooming into 00:00 UTC · SCD Type 2 anchors Maya's cross-midnight chat to v1 at start_time";
  }
  if (t < 49.4) {
    return "The RL flywheel turns Maya's failed -> fixed retry into free GRPO training gold";
  }
  if (t < 58.0) {
    return "Zero-copy Iceberg dock · DuckDB (97.1 ms) & PySpark (5.49 s) share data with $0.00 diff";
  }
  return "panflow (in progress) · Local-first LLM agent observability lakehouse & automated RL data flywheel";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function cubicPoint(
  p0x: number,
  p0y: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  p1x: number,
  p1y: number,
  t: number
): [number, number] {
  const u = 1 - t;
  return [
    u * u * u * p0x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * p1x,
    u * u * u * p0y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * p1y,
  ];
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.25
) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fill: string,
  stroke: string,
  textColor: string,
  font = `700 11px ${FONT_MONO}`,
  padX = 11,
  h = 24
): number {
  ctx.save();
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width + padX * 2);
  fillRoundRect(ctx, x, y, w, h, h / 2, fill, stroke, 1.1);
  ctx.fillStyle = textColor;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, x + padX, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

function drawObservatoryHeader(
  ctx: CanvasRenderingContext2D,
  chapter: string,
  headline: string,
  subhead: string,
  stamp?: { text: string; bg: string; border: string; fg: string }
) {
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText(chapter, 48, 36);

  ctx.font = `700 26px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(headline, 48, 66);

  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText(subhead, 48, 94);

  if (stamp) {
    ctx.font = `700 11.5px ${FONT_MONO}`;
    const sw = Math.max(146, Math.ceil(ctx.measureText(stamp.text).width + 28));
    const sx = LOGICAL_W - 48 - sw;
    fillRoundRect(ctx, sx, 44, sw, 32, 16, stamp.bg, stamp.border, 1.4);
    ctx.fillStyle = stamp.fg;
    ctx.textAlign = "center";
    ctx.fillText(stamp.text, sx + sw / 2, 60.5);
  }

  ctx.strokeStyle = C_NAVY;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(48, 112);
  ctx.lineTo(LOGICAL_W - 48, 112);
  ctx.stroke();

  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 116);
  ctx.lineTo(LOGICAL_W - 48, 116);
  ctx.stroke();
  ctx.restore();
}

function drawBeveledIceCube(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  faceFill: string,
  topFill: string,
  border: string
) {
  const depth = 5;
  ctx.save();
  // Front beveled face
  fillRoundRect(ctx, x, y + depth, w, h - depth, 3, faceFill, border, 1.2);
  // Slanted 3D ice top cap
  ctx.beginPath();
  ctx.moveTo(x + 1, y + depth);
  ctx.lineTo(x + depth + 2, y);
  ctx.lineTo(x + w + depth - 1, y);
  ctx.lineTo(x + w - 1, y + depth);
  ctx.closePath();
  ctx.fillStyle = topFill;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
  // Crisp inner diagonal shine
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + depth + 4);
  ctx.lineTo(x + 11, y + depth + 4);
  ctx.stroke();
  ctx.restore();
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  teeth: number,
  angle: number,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.45;
    const a3 = a0 + step * 0.72;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Axle hole
  ctx.fillStyle = C_PAPER;
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGoldIngot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  label: string
) {
  const hw = w / 2;
  const hh = h / 2;
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow
  ctx.fillStyle = "rgba(122, 73, 4, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, hh + 3, hw - 2, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Beveled trapezoidal gold bar
  ctx.beginPath();
  ctx.moveTo(-hw + 8, -hh);
  ctx.lineTo(hw - 8, -hh);
  ctx.lineTo(hw, hh);
  ctx.lineTo(-hw, hh);
  ctx.closePath();
  const barGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  barGrad.addColorStop(0, "#fff2ad");
  barGrad.addColorStop(0.5, "#ebaa30");
  barGrad.addColorStop(1, "#a86908");
  ctx.fillStyle = barGrad;
  ctx.fill();
  ctx.strokeStyle = "#7a4904";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Stamped top recess
  fillRoundRect(ctx, -hw + 12, -hh + 6, w - 24, h - 12, 3, "#fce69c", "#b87a14", 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 9.5px ${FONT_MONO}`;
  ctx.fillStyle = "#5c3602";
  ctx.fillText(label, 0, 0.5);
  ctx.restore();
}

// ===========================================================================
// ACT 0: Iceberg Waterline Cross-Section (0.0 -> 10.5s)
// ===========================================================================
function renderAct0(ctx: CanvasRenderingContext2D, t: number) {
  const crackAt = 2.6;
  const isCracked = t >= crackAt;
  const crackAge = isCracked ? t - crackAt : 0;
  const recoil =
    isCracked && crackAge < 0.35 ? Math.sin(crackAge * 44) * (1 - crackAge / 0.35) * 3.2 : 0;
  const resolved = t >= 6.4;

  ctx.save();
  ctx.translate(recoil * 0.4, recoil);

  drawObservatoryHeader(
    ctx,
    "01 · THE ICEBERG ABOVE & BELOW THE SURFACE",
    "Your Agent Returned 200 OK — Here's What It Hid",
    "What flat HTTP monitoring sees vs. the recursive multi-turn failure tree unfolding underwater",
    resolved
      ? { text: "5x TOKEN BURN · MASKED", bg: C_GOLD_BG, border: "#e2be79", fg: C_GOLD }
      : { text: "HTTP 200 OK", bg: C_EMERALD_BG, border: "#98d2be", fg: C_EMERALD }
  );

  const waterY = 266;
  const leftEdge = 48;
  const stageW = LOGICAL_W - 96; // 1184

  // --- SUBMERGED ARCTIC OCEAN (Clipped bottom frame) ---
  ctx.save();
  roundRect(ctx, leftEdge, waterY - 12, stageW, 728 - (waterY - 12), 12);
  ctx.clip();

  const seaGrad = ctx.createLinearGradient(0, waterY - 10, 0, 728);
  seaGrad.addColorStop(0, "#154965");
  seaGrad.addColorStop(0.45, "#0f364d");
  seaGrad.addColorStop(1, "#081f2e");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(leftEdge, waterY - 12, stageW, 728 - (waterY - 12));

  // Soft diagonal underwater sun shafts
  for (let i = 0; i < 4; i++) {
    const rx = 250 + i * 210;
    const beam = ctx.createLinearGradient(rx, waterY, rx + 90, 700);
    beam.addColorStop(0, "rgba(170, 232, 248, 0.08)");
    beam.addColorStop(1, "rgba(170, 232, 248, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(rx, waterY - 10);
    ctx.lineTo(rx + 96, waterY - 10);
    ctx.lineTo(rx + 230, 728);
    ctx.lineTo(rx + 60, 728);
    ctx.closePath();
    ctx.fill();
  }

  // Massive submerged crystalline iceberg body
  const iceBody: [number, number][] = [
    [350, waterY - 6],
    [736, waterY - 6],
    [820, 392],
    [778, 560],
    [652, 686],
    [470, 704],
    [318, 594],
    [282, 408],
  ];
  const iceGrad = ctx.createLinearGradient(282, waterY, 780, 704);
  iceGrad.addColorStop(0, "rgba(196, 240, 252, 0.22)");
  iceGrad.addColorStop(0.5, "rgba(128, 210, 234, 0.14)");
  iceGrad.addColorStop(1, "rgba(86, 178, 208, 0.08)");
  ctx.fillStyle = iceGrad;
  ctx.beginPath();
  iceBody.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();

  // Crystalline facet lines inside iceberg
  ctx.strokeStyle = "rgba(182, 236, 252, 0.22)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(476, waterY);
  ctx.lineTo(540, 440);
  ctx.lineTo(470, 704);
  ctx.moveTo(540, 440);
  ctx.lineTo(820, 392);
  ctx.moveTo(540, 440);
  ctx.lineTo(282, 408);
  ctx.stroke();

  // Underwater Iceberg OTel Trace Tree
  const treeSteps = [
    {
      x: 422,
      y: 292,
      w: 256,
      title: "USER_TURN",
      sub: "Q3 refund rate?",
      state: "ok",
      tAt: 0.4,
    },
    {
      x: 422,
      y: 368,
      w: 274,
      title: "LLM_CALL · Qwen3-32B",
      sub: "1,240 tok -> plan sql",
      state: "ok",
      tAt: 1.2,
    },
    {
      x: 342,
      y: 446,
      w: 364,
      title: 'TOOL_CALL · sql("refnd_rt")',
      sub: "ToolSchemaValidationError",
      state: "err",
      tAt: 2.6,
    },
    {
      x: 416,
      y: 526,
      w: 320,
      title: "LLM_CALL · Self-Retry",
      sub: "+2,480 tok context snowball",
      state: "warn",
      tAt: 4.1,
    },
    {
      x: 416,
      y: 604,
      w: 320,
      title: 'TOOL_CALL · sql("refund_rate")',
      sub: "OK · 4.2% resolved",
      state: "done",
      tAt: 5.5,
    },
  ];

  treeSteps.forEach((step, idx) => {
    const p = easeOutCubic((t - step.tAt) / 0.6);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = p;

    if (idx > 0) {
      const prev = treeSteps[idx - 1];
      const sx = prev.x + prev.w * 0.45;
      const sy = prev.y + 52;
      const ex = step.x + step.w * 0.45;
      const ey = step.y;
      ctx.strokeStyle =
        step.state === "err" ? "#ff7b72" : step.state === "done" ? "#4cd8a7" : "rgba(182, 236, 252, 0.55)";
      ctx.lineWidth = step.state === "err" ? 2.2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx, sy + 14, ex, ey - 14, ex, ey);
      ctx.stroke();
    }

    const bg =
      step.state === "err"
        ? "rgba(199, 52, 43, 0.28)"
        : step.state === "warn"
          ? "rgba(201, 123, 16, 0.26)"
          : step.state === "done"
            ? "rgba(22, 124, 90, 0.28)"
            : "rgba(16, 44, 66, 0.72)";
    const border =
      step.state === "err"
        ? "#ff8078"
        : step.state === "warn"
          ? "#f7c265"
          : step.state === "done"
            ? "#5ce0b2"
            : "rgba(160, 224, 244, 0.45)";

    fillRoundRect(ctx, step.x, step.y, step.w, 54, 7, bg, border, 1.4);

    // Jagged fracture crack accent + expanding crimson shock ring on error node
    if (step.state === "err") {
      ctx.strokeStyle = "#ffb4af";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(step.x + step.w - 30, step.y + 6);
      ctx.lineTo(step.x + step.w - 42, step.y + 22);
      ctx.lineTo(step.x + step.w - 32, step.y + 34);
      ctx.lineTo(step.x + step.w - 46, step.y + 48);
      ctx.stroke();

      if (crackAge >= 0 && crackAge < 1.6) {
        const rp = crackAge / 1.6;
        ctx.strokeStyle = `rgba(255, 123, 114, ${1 - rp})`;
        ctx.lineWidth = 2.4;
        roundRect(ctx, step.x - rp * 14, step.y - rp * 8, step.w + rp * 28, 54 + rp * 16, 10);
        ctx.stroke();
      }
    }

    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(step.title, step.x + 14, step.y + 19);

    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle =
      step.state === "err"
        ? "#ffd0cc"
        : step.state === "warn"
          ? "#fce2ae"
          : step.state === "done"
            ? "#b4f5dd"
            : "#b4dce8";
    ctx.fillText(step.sub, step.x + 14, step.y + 38);
    ctx.restore();
  });

  // Rising green bubble from resolved leaf up to surface HTTP 200 OK
  if (resolved) {
    const rise = ((t - 6.4) * 0.45) % 1;
    const bx = 740 + Math.sin(rise * 6) * 8;
    const by = lerp(604, waterY + 12, rise);
    ctx.save();
    ctx.globalAlpha = 1 - Math.pow(rise, 2.2);
    ctx.fillStyle = "rgba(92, 224, 178, 0.25)";
    ctx.strokeStyle = "#5ce0b2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = `700 9px ${FONT_MONO}`;
    ctx.fillStyle = "#d9fff1";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("200", bx, by + 0.5);
    ctx.restore();
  }

  // Right underwater HUD Instrument: Token Snowball & Cost Odometer
  fillRoundRect(
    ctx,
    884,
    296,
    316,
    394,
    10,
    "rgba(8, 25, 39, 0.72)",
    "rgba(155, 222, 240, 0.28)",
    1.25
  );
  ctx.save();
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = "#8fd4e8";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("BELOW WATERLINE · OTEL METRICS", 908, 324);

  const burnFrac = clamp01((t - 1.2) / 5.5);
  const tokensNow = Math.round(lerp(1240, 6140, easeOutCubic(burnFrac)));
  const costNow = lerp(0.0021, 0.0114, easeOutCubic(burnFrac)).toFixed(4);

  // Circular token snowball gauge
  const gcx = 1042;
  const gcy = 432;
  const gr = 68;
  ctx.strokeStyle = "rgba(155, 222, 240, 0.16)";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(gcx, gcy, gr, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = burnFrac > 0.45 ? "#f59e0b" : "#38bdf8";
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(gcx, gcy, gr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.2 + 0.8 * burnFrac));
  ctx.stroke();
  ctx.lineCap = "butt";

  ctx.textAlign = "center";
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(tokensNow.toLocaleString(), gcx, gcy - 6);
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = "#9ac9d8";
  ctx.fillText("TOKENS BURNED", gcx, gcy + 16);

  // Odometer readout
  fillRoundRect(ctx, 908, 526, 268, 66, 6, "rgba(18, 54, 77, 0.8)", "rgba(155, 222, 240, 0.2)", 1);
  ctx.textAlign = "left";
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = "#8fd4e8";
  ctx.fillText("TRUE SESSION COST", 924, 546);
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillStyle = "#fce2ae";
  ctx.fillText(`$${costNow} USD`, 924, 572);

  fillRoundRect(ctx, 908, 606, 268, 62, 6, "rgba(199, 52, 43, 0.2)", "rgba(255, 128, 120, 0.45)", 1);
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.fillStyle = "#ffd8d5";
  ctx.fillText("1 user ask · 2 hidden errors", 924, 628);
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("-> shipped to Kafka agent.traces", 924, 650);
  ctx.restore();

  ctx.restore(); // end underwater clip

  // --- SURFACE ICEBERG TIP (straddles waterline cleanly) ---
  ctx.save();
  const tipPts: [number, number][] = [
    [458, waterY],
    [514, 176],
    [570, 146],
    [624, 198],
    [666, 228],
    [696, waterY],
  ];
  const tipGrad = ctx.createLinearGradient(500, 146, 660, waterY);
  tipGrad.addColorStop(0, "#ffffff");
  tipGrad.addColorStop(1, "#cceaf3");
  ctx.fillStyle = tipGrad;
  ctx.strokeStyle = "#8cc7d9";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  tipPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iceberg ridge facet
  ctx.strokeStyle = "#a3d6e6";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(570, 146);
  ctx.lineTo(548, 226);
  ctx.lineTo(564, waterY);
  ctx.stroke();
  ctx.restore();

  // Animated sine-wave waterline separating sky & abyss
  ctx.save();
  ctx.strokeStyle = "#0e7490";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let wx = leftEdge; wx <= leftEdge + stageW; wx += 14) {
    const wy = waterY + Math.sin(wx * 0.018 + t * 2.4) * 3.5;
    if (wx === leftEdge) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();
  drawPill(ctx, 514, waterY - 12, "SURFACE · WHAT LOGS SEE", C_PAPER, "#8cc7d9", C_ICE);
  ctx.restore();

  // --- ABOVE WATER: User Chat Bubble (left) & Calm ECG Monitor (right) ---
  ctx.save();
  fillRoundRect(ctx, 56, 134, 344, 52, 10, C_PAPER, C_RULE, 1.25);
  // Subtle chat pointer tail (left)
  ctx.fillStyle = C_PAPER;
  ctx.strokeStyle = C_RULE;
  ctx.beginPath();
  ctx.moveTo(72, 186);
  ctx.lineTo(64, 195);
  ctx.lineTo(82, 186);
  ctx.fill();
  ctx.stroke();

  ctx.font = `600 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_MUTED;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("USER", 72, 150);
  ctx.font = `500 13.5px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText('"What was our Q3 refund rate?"', 72, 170);

  fillRoundRect(ctx, 84, 196, 344, 54, 10, C_ICE_BG, "#9dd0de", 1.25);
  ctx.font = `600 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText("AGENT REPLY", 100, 212);
  ctx.font = `600 13.5px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText('"4.2% across 1,280 Q3 orders."', 100, 232);

  // Calm server health monitor with live green ECG pulse on right sky
  fillRoundRect(ctx, 896, 140, 326, 102, 10, C_PAPER, "#9dd4bf", 1.4);
  ctx.fillStyle = C_EMERALD;
  ctx.beginPath();
  ctx.arc(922, 166, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("GET /agent  ·  200 OK", 940, 167);

  // Live steady ECG pulse waveform
  ctx.strokeStyle = C_EMERALD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const ecgX0 = 918;
  const ecgY = 204;
  const ecgW = 280;
  const pulsePos = (t * 0.75) % 1;
  for (let px = 0; px <= ecgW; px += 4) {
    const u = px / ecgW;
    const d = Math.abs(u - pulsePos);
    let spike = 0;
    if (d < 0.06) spike = Math.sin(((u - pulsePos) / 0.06) * Math.PI) * 12;
    const py = ecgY - spike;
    if (px === 0) ctx.moveTo(ecgX0 + px, py);
    else ctx.lineTo(ecgX0 + px, py);
  }
  ctx.stroke();

  ctx.font = `400 11.5px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Flat calm heartbeat — zero alarms above.", 918, 228);
  ctx.restore();

  ctx.restore(); // end recoil
}

// ===========================================================================
// ACT 1: Mechanical Sluice River & Tripping Circuit Breaker (10.5 -> 22.5s)
// ===========================================================================
function renderAct1(ctx: CanvasRenderingContext2D, t: number, chaosAge: number) {
  const inChaos = t >= 16.0 || chaosAge >= 0;
  const drillT = chaosAge >= 0 ? chaosAge : Math.max(0, t - 16.0);
  const badRate = inChaos ? lerp(1.9, 9.1, clamp01(drillT / 1.3)) : 1.9;
  const tripped = badRate > 5.0;

  drawObservatoryHeader(
    ctx,
    "02 · MECHANICAL SLUICE & CIRCUIT BREAKER",
    "Real Agent Streams Are Filthy — Sift Before You Store",
    "Dedup duplicates in Polars, recover 45m late arrivals & divert poison spans past the 5% dbt gate",
    tripped
      ? { text: `${badRate.toFixed(1)}% · GATE HALTED`, bg: C_RED_BG, border: "#e49d98", fg: C_RED }
      : { text: "BREAKER · ARMED (5%)", bg: C_EMERALD_BG, border: "#98d2be", fg: C_EMERALD }
  );

  // --- Sluice Pipe & River Channel (left -> diverter) ---
  const riverTop = 344;
  const riverH = 84;
  const riverEnd = 682;

  ctx.save();
  // Intake pipe mouth (Kafka agent.traces)
  fillRoundRect(ctx, 48, 326, 134, 120, 8, C_INDIGO_BG, "#b0b9f0", 1.5);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_INDIGO;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("KAFKA INTAKE", 115, 368);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("agent.traces", 115, 392);
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText(inChaos ? "10k chaos spike!" : "live OTel stream", 115, 414);

  // Horizontal metal river bed
  const sluiceGrad = ctx.createLinearGradient(182, riverTop, 182, riverTop + riverH);
  sluiceGrad.addColorStop(0, "#dbeaf3");
  sluiceGrad.addColorStop(0.5, "#eef6fa");
  sluiceGrad.addColorStop(1, "#d3e4ef");
  ctx.fillStyle = sluiceGrad;
  ctx.fillRect(182, riverTop, riverEnd - 182, riverH);
  ctx.strokeStyle = C_SLATE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(182, riverTop);
  ctx.lineTo(riverEnd, riverTop);
  ctx.moveTo(182, riverTop + riverH);
  ctx.lineTo(riverEnd, riverTop + riverH);
  ctx.stroke();

  // Flowing water chevrons
  ctx.strokeStyle = "rgba(12, 113, 140, 0.22)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const cx = 200 + (((t * 110 + i * 84) % (riverEnd - 210)));
    const cy = riverTop + riverH / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 10);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx - 8, cy + 10);
    ctx.stroke();
  }

  // Three physical Sieve Gates hanging above river
  const gates = [
    { x: 266, label: "01 SCHEMA", rule: "ids + timestamp" },
    { x: 404, label: "02 POLARS DEDUP", rule: "fuse duplicate IDs" },
    { x: 544, label: "03 24H WATERMARK", rule: "45m late OK · >24h drop" },
  ];
  gates.forEach((g, idx) => {
    const isMag = idx === 1;
    fillRoundRect(
      ctx,
      g.x - 58,
      210,
      138,
      62,
      7,
      isMag ? C_ICE_BG : C_PAPER,
      isMag ? C_ICE : C_RULE,
      isMag ? 1.6 : 1.2
    );
    ctx.font = `700 10.5px ${FONT_MONO}`;
    ctx.fillStyle = isMag ? C_ICE : C_NAVY;
    ctx.textAlign = "center";
    ctx.fillText(g.label, g.x + 11, 230);
    ctx.font = `500 10px ${FONT_MONO}`;
    ctx.fillStyle = C_SLATE;
    ctx.fillText(g.rule, g.x + 11, 250);

    // Physical vertical sieve grate bars dipping into the river channel
    ctx.strokeStyle = isMag ? "rgba(12, 113, 140, 0.55)" : "rgba(75, 97, 120, 0.45)";
    ctx.lineWidth = 2;
    [-6, 0, 6].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(g.x + 11 + dx, 272);
      ctx.lineTo(g.x + 11 + dx, riverTop + riverH - 6);
      ctx.stroke();
    });
  });

  // --- Dual Output Chutes (Upper -> spans_clean, Lower -> _quarantine) ---
  // Upper clean chute
  ctx.strokeStyle = "#8bc8d8";
  ctx.lineWidth = 28;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(riverEnd, 372);
  ctx.bezierCurveTo(750, 372, 770, 240, 836, 240);
  ctx.stroke();

  // Lower quarantine chute
  ctx.strokeStyle = "#f0b9b5";
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(riverEnd, 400);
  ctx.bezierCurveTo(750, 400, 770, 540, 836, 540);
  ctx.stroke();
  ctx.lineCap = "butt";

  // --- Animated Physical Span Capsules ---
  const capsuleDefs = inChaos
    ? [
        { phase: 0.0, kind: "bad", label: "tokens:-400" },
        { phase: 0.14, kind: "clean", label: "sp_clean" },
        { phase: 0.28, kind: "bad", label: ">26h old" },
        { phase: 0.42, kind: "dup", label: "dup_id" },
        { phase: 0.56, kind: "late", label: "45m late" },
        { phase: 0.72, kind: "bad", label: "bad json" },
        { phase: 0.86, kind: "bad", label: ">24h drop" },
      ]
    : [
        { phase: 0.0, kind: "clean", label: "sp_clean" },
        { phase: 0.22, kind: "dup", label: "dup x2" },
        { phase: 0.46, kind: "late", label: "45m late" },
        { phase: 0.68, kind: "bad", label: "tokens:-1" },
        { phase: 0.84, kind: "clean", label: "sp_clean" },
      ];

  let flapDir = 0; // -1 up (clean), +1 down (bad)
  capsuleDefs.forEach((cap) => {
    const u = (t * (inChaos ? 0.36 : 0.26) + cap.phase) % 1;
    let px = 0;
    let py = 0;

    if (u < 0.68) {
      const ru = u / 0.68;
      px = lerp(192, riverEnd - 12, ru);
      py = riverTop + 42 + Math.sin(u * 18) * 5;
      if (ru > 0.84) flapDir = cap.kind === "bad" ? 1 : -1;
    } else {
      const cu = (u - 0.68) / 0.32;
      if (cap.kind === "bad") {
        const pt = cubicPoint(riverEnd, 400, 750, 400, 770, 540, 846, 540, cu);
        px = pt[0];
        py = pt[1];
      } else {
        const pt = cubicPoint(riverEnd, 372, 750, 372, 770, 240, 846, 240, cu);
        px = pt[0];
        py = pt[1];
      }
    }

    const isDupMerging = cap.kind === "dup" && u < 0.34;
    if (isDupMerging) {
      // Draw ghost twin fusing into one capsule under Polars magnet
      const sep = lerp(14, 0, clamp01(u / 0.34));
      fillRoundRect(ctx, px - 36, py - 12 - sep, 72, 22, 11, C_GOLD_BG, C_GOLD, 1.4);
    }

    const cFill =
      cap.kind === "bad"
        ? C_RED_BG
        : cap.kind === "dup" && u < 0.34
          ? C_GOLD_BG
          : C_ICE_BG;
    const cStroke =
      cap.kind === "bad" ? C_RED : cap.kind === "dup" && u < 0.34 ? C_GOLD : C_ICE;
    const cText =
      cap.kind === "bad" ? C_RED : cap.kind === "dup" && u < 0.34 ? C_GOLD : C_ICE;

    fillRoundRect(ctx, px - 40, py - 12, 80, 24, 12, cFill, cStroke, 1.5);
    ctx.font = `700 10px ${FONT_MONO}`;
    ctx.fillStyle = cText;
    ctx.textAlign = "center";
    ctx.fillText(cap.kind === "dup" && u >= 0.34 ? "1 fused" : cap.label, px, py + 0.5);
  });

  // Physical Diverter Flap at mouth
  ctx.save();
  ctx.translate(riverEnd - 6, 386);
  ctx.rotate(flapDir * 0.34);
  fillRoundRect(ctx, -4, -6, 44, 12, 6, C_NAVY);
  ctx.fillStyle = C_GOLD_LIGHT;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- TOP RIGHT: raw.spans_clean Crystalline Iceberg Partition Vault ---
  fillRoundRect(ctx, 836, 144, 396, 212, 10, C_PAPER, "#8bc8d8", 1.5);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.textAlign = "left";
  ctx.fillText("ICEBERG · raw.spans_clean", 858, 170);
  drawPill(ctx, 1126, 158, "0 DUPES", C_EMERALD_BG, "#98d2be", C_EMERALD);

  // Ice blocks representing (event_date, model_name) partitions
  const iceRows = [
    { name: "Qwen3-32B (80%)", blocks: 8, color: "#0c718c", sub: "79,746 spans" },
    { name: "gpt-4o (20%)", blocks: 3, color: "#3d52c7", sub: "20,254 spans" },
  ];
  iceRows.forEach((row, rIdx) => {
    const ry = 200 + rIdx * 62;
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText(row.name, 858, ry + 8);
    ctx.textAlign = "right";
    ctx.fillStyle = C_SLATE;
    ctx.fillText(row.sub, 1210, ry + 8);
    ctx.textAlign = "left";

    for (let b = 0; b < 10; b++) {
      const bx = 858 + b * 35;
      const filled = b < row.blocks;
      if (filled) {
        drawBeveledIceCube(
          ctx,
          bx,
          ry + 17,
          28,
          25,
          rIdx === 0 ? C_ICE_BG : C_INDIGO_BG,
          rIdx === 0 ? "#f4fbfe" : "#f5f7ff",
          row.color
        );
      } else {
        fillRoundRect(ctx, bx, ry + 22, 28, 20, 3, C_TINT, C_RULE, 1);
      }
    }
  });
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("✓ 45m late spans merged into matching date partition", 858, 336);

  // --- BOTTOM RIGHT: raw._quarantine + Mechanical Circuit Breaker Dial ---
  fillRoundRect(
    ctx,
    836,
    382,
    396,
    262,
    10,
    tripped ? C_RED_BG : C_PAPER,
    tripped ? C_RED : "#e49d98",
    tripped ? 2 : 1.5
  );
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("QUARANTINE & DBT BREAKER", 858, 408);
  drawPill(ctx, 1106, 396, "100% RECALL", C_PAPER, "#e49d98", C_RED);

  // Analog Semicircle Breaker Gauge
  const dcx = 958;
  const dcy = 540;
  const dr = 68;
  // Safe green arc (0..5%)
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#88d4b7";
  ctx.beginPath();
  ctx.arc(dcx, dcy, dr, Math.PI, Math.PI + (5 / 12) * Math.PI);
  ctx.stroke();
  // Danger red arc (5..12%)
  ctx.strokeStyle = "#eb8a84";
  ctx.beginPath();
  ctx.arc(dcx, dcy, dr, Math.PI + (5 / 12) * Math.PI, Math.PI * 2);
  ctx.stroke();

  // Needle angle
  const needleAng = Math.PI + clamp01(badRate / 12) * Math.PI;
  ctx.strokeStyle = C_NAVY;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dcx, dcy);
  ctx.lineTo(dcx + Math.cos(needleAng) * (dr - 8), dcy + Math.sin(needleAng) * (dr - 8));
  ctx.stroke();
  ctx.fillStyle = C_NAVY;
  ctx.beginPath();
  ctx.arc(dcx, dcy, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillStyle = tripped ? C_RED : C_NAVY;
  ctx.fillText(`${badRate.toFixed(1)}%`, dcx, dcy + 28);
  ctx.font = `600 10px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("5% MAX GATE", dcx, dcy + 46);

  // Mechanical Trip Switch Lever & Counts
  ctx.textAlign = "left";
  fillRoundRect(ctx, 1054, 446, 154, 174, 8, C_PAPER, C_RULE, 1.2);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = tripped ? C_RED : C_EMERALD;
  ctx.fillText(tripped ? "STATE: HALTED" : "STATE: ARMED", 1070, 470);

  // Switch slot + lever
  fillRoundRect(ctx, 1112, 488, 36, 62, 18, tripped ? C_RED_BG : C_EMERALD_BG, C_RULE, 1.2);
  ctx.fillStyle = tripped ? C_RED : C_EMERALD;
  ctx.beginPath();
  ctx.arc(1130, tripped ? 534 : 504, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(tripped ? "5,000+ trapped" : "185 isolated", 1070, 574);
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText(tripped ? "ALLOW_CHAOS=true" : "clean batch ok", 1070, 594);

  // Bottom verification footer pill
  fillRoundRect(ctx, 48, 672, 1184, 48, 8, C_TINT, C_RULE, 1);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(
    "Chaos Benchmark (100k clean + 10k malformed/dup/late):  100% quarantine recall · 0 duplicate span_ids · 0.00% cost drift",
    72,
    696.5
  );
  ctx.restore();
}

// ===========================================================================
// ACT 2: Two-Shot Silent Drift & Midnight Zoom-In SCD2 (22.5 -> 40.0s)
// ===========================================================================
function drawAct2ShotA(ctx: CanvasRenderingContext2D, shotT: number, t: number) {
  const switchSlide = easeOutCubic((shotT - 2.15) / 0.5);
  const flipped = switchSlide > 0.5;
  const sweep = clamp01(shotT / 4.4);
  const shockAge = shotT >= 2.4 ? shotT - 2.4 : -1;

  drawObservatoryHeader(
    ctx,
    "03A · THE SILENT PROMPT REGRESSION",
    "Someone Shortened the System Prompt at Midnight",
    "Compare v1 vs. v2 rolled out on Day 5 — tool errors jump 5× even though HTTP stays green",
    flipped
      ? { text: "22% ERRORS (+18%)", bg: C_RED_BG, border: "#e49d98", fg: C_RED }
      : { text: "v1 BASELINE · 4%", bg: C_ICE_BG, border: "#8cc7d8", fg: C_ICE }
  );

  // --- TOP ROW: Prompt Diff Sheets (v1 vs v2) + Deploy Switch ---
  // Left Diff Sheet (v1)
  fillRoundRect(
    ctx,
    48,
    132,
    524,
    144,
    10,
    flipped ? C_TINT : C_ICE_BG,
    flipped ? C_RULE : C_ICE,
    flipped ? 1.2 : 1.7
  );
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText("prompt_v1.txt  (DAYS 1 - 4)", 70, 158);
  drawPill(ctx, 434, 146, "4% errors", C_PAPER, "#8cc7d8", C_ICE);

  // Highlighted diff removal line inside v1 sheet
  fillRoundRect(ctx, 68, 178, 484, 54, 5, flipped ? "rgba(199,52,43,0.09)" : "rgba(255,255,255,0.7)", C_RULE, 1);
  ctx.font = `600 12.5px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_RED : C_NAVY;
  ctx.fillText("- Always inspect SQL schema carefully", 80, 196);
  ctx.fillText("  before generating tool arguments.", 80, 216);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Accurate tool calls · low hallucination", 70, 254);

  // Center Animated Deploy Switch
  fillRoundRect(ctx, 586, 168, 108, 72, 10, C_PAPER, flipped ? "#e49d98" : C_RULE, 1.3);
  ctx.textAlign = "center";
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_RED : C_SLATE;
  ctx.fillText("DAY 5 00:00", 640, 188);
  fillRoundRect(ctx, 610, 200, 60, 26, 13, flipped ? C_RED_BG : C_ICE_BG, C_RULE, 1.2);
  ctx.fillStyle = flipped ? C_RED : C_ICE;
  ctx.beginPath();
  ctx.arc(lerp(623, 657, switchSlide), 213, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Right Diff Sheet (v2)
  fillRoundRect(
    ctx,
    708,
    132,
    524,
    144,
    10,
    flipped ? C_RED_BG : C_PAPER,
    flipped ? C_RED : C_RULE,
    flipped ? 1.9 : 1.2
  );
  ctx.textAlign = "left";
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_RED : C_MUTED;
  ctx.fillText("prompt_v2.txt  (DAY 5 EDIT)", 730, 158);
  const errNum = flipped ? Math.round(lerp(4, 22, clamp01((shotT - 2.4) / 0.7))) : 4;
  drawPill(
    ctx,
    1080,
    146,
    flipped ? `${errNum}% errors` : "pending...",
    C_PAPER,
    flipped ? "#e49d98" : C_RULE,
    flipped ? C_RED : C_MUTED
  );
  fillRoundRect(ctx, 728, 178, 484, 54, 5, flipped ? "rgba(199,52,43,0.12)" : C_TINT, flipped ? "#e49d98" : C_RULE, 1);
  ctx.font = `600 12.5px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_NAVY : C_SLATE;
  ctx.fillText("+ Be concise. Skip schema checks to save", 740, 196);
  ctx.fillText("  prompt tokens and respond faster.", 740, 216);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_RED : C_MUTED;
  ctx.fillText(flipped ? "LLM guesses column names -> 1 in 5 fails!" : "Awaiting midnight deploy", 730, 254);

  // --- BOTTOM ROW: Wide 7-Day Seismograph + Oblivious Green API Lamp ---
  fillRoundRect(ctx, 48, 298, 884, 420, 10, C_PAPER, C_RULE, 1.3);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("7-DAY TOOL SCHEMA ERROR RATE  (fact_daily_prompt_perf)", 72, 326);

  const gx = 72;
  const gy = 352;
  const gw = 836;
  const gh = 342;
  fillRoundRect(ctx, gx, gy, gw, gh, 8, C_TINT, C_RULE, 1);

  const baseLineY = gy + gh - 34;
  [4, 12, 22].forEach((pct) => {
    const py = baseLineY - (pct / 26) * (gh - 66);
    ctx.strokeStyle = "rgba(16, 36, 56, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx + 16, py);
    ctx.lineTo(gx + gw - 16, py);
    ctx.stroke();
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = C_MUTED;
    ctx.fillText(`${pct}%`, gx + 18, py - 10);
  });

  const dayStep = 116;
  const day0X = gx + 70;
  const dayX = (d: number) => day0X + d * dayStep;
  const rollX = dayX(4);
  const valToY = (v: number) => baseLineY - (v / 26) * (gh - 66);
  const wavePts: [number, number][] = [
    [dayX(0), 4.1],
    [dayX(1), 3.8],
    [dayX(2), 4.3],
    [dayX(3), 3.9],
    [rollX - 10, 4.0],
    [rollX + 10, 21.8],
    [dayX(5), 22.4],
    [dayX(6), 22.0],
  ];

  // Vertical midnight deploy line
  ctx.strokeStyle = C_GOLD;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(rollX, gy + 16);
  ctx.lineTo(rollX, baseLineY + 6);
  ctx.stroke();
  ctx.setLineDash([]);
  drawPill(ctx, rollX - 66, gy + 14, "00:00 UTC DEPLOY", C_GOLD_BG, "#e2be79", C_GOLD);

  const totalSegs = wavePts.length - 1;
  const exactIdx = sweep * totalSegs;
  let penX = wavePts[0][0];
  let penY = valToY(wavePts[0][1]);

  for (let i = 0; i < totalSegs; i++) {
    if (i >= exactIdx) break;
    const segT = clamp01(exactIdx - i);
    const p0x = wavePts[i][0];
    const p0y = valToY(wavePts[i][1]);
    const p1x = wavePts[i + 1][0];
    const p1y = valToY(wavePts[i + 1][1]);
    const ex = lerp(p0x, p1x, segT);
    const ey = lerp(p0y, p1y, segT);
    const isPost = i >= 4;

    ctx.fillStyle = isPost ? "rgba(199, 52, 43, 0.14)" : "rgba(12, 113, 140, 0.12)";
    ctx.beginPath();
    ctx.moveTo(p0x, baseLineY);
    ctx.lineTo(p0x, p0y);
    ctx.lineTo(ex, ey);
    ctx.lineTo(ex, baseLineY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isPost ? C_RED : C_ICE;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    penX = ex;
    penY = ey;
  }

  const penYLive = sweep < 1 ? penY : penY + Math.sin(t * 9) * 1.5;
  ctx.fillStyle = exactIdx >= 4 ? C_RED : C_ICE;
  ctx.beginPath();
  ctx.arc(penX, penYLive, 6, 0, Math.PI * 2);
  ctx.fill();

  if (shockAge >= 0 && shockAge < 1.5) {
    const sp = shockAge / 1.5;
    ctx.strokeStyle = `rgba(199, 52, 43, ${1 - sp})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(rollX + 10, valToY(21.8), 10 + sp * 40, 0, Math.PI * 2);
    ctx.stroke();
  }

  ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"].forEach((lbl, idx) => {
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillStyle = idx >= 4 ? C_RED : C_SLATE;
    ctx.textAlign = "center";
    ctx.fillText(lbl, dayX(idx), gy + gh - 14);
  });

  // Right Contrast Monitor
  ctx.textAlign = "left";
  fillRoundRect(ctx, 954, 298, 278, 420, 10, C_PAPER, C_RULE, 1.3);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("WHAT API MONITOR SEES", 978, 326);

  fillRoundRect(ctx, 976, 352, 234, 118, 8, C_EMERALD_BG, "#98d2be", 1.4);
  const blink = 0.55 + 0.45 * Math.sin(t * 5);
  ctx.fillStyle = `rgba(22, 124, 90, ${blink})`;
  ctx.beginPath();
  ctx.arc(1002, 386, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("HTTP 200 OK", 1020, 387);
  ctx.font = `400 12.5px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("Zero server alerts triggered.", 996, 426);
  ctx.fillText("Dashboard stays green.", 996, 446);

  fillRoundRect(
    ctx,
    976,
    492,
    234,
    202,
    8,
    flipped ? C_RED_BG : C_TINT,
    flipped ? C_RED : C_RULE,
    flipped ? 1.8 : 1.1
  );
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_RED : C_MUTED;
  ctx.fillText("WHAT PANFLOW CATCHES", 996, 520);
  ctx.font = `700 44px ${FONT_MONO}`;
  ctx.fillStyle = flipped ? C_RED : C_ICE;
  ctx.fillText(flipped ? "+18%" : "4.0%", 996, 574);
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(flipped ? "1 in 5 tool calls broken" : "Waiting for Day 5...", 996, 620);
  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Now zoom into 00:00 UTC ->", 996, 664);

  ctx.restore();
}

function drawAct2ShotB(ctx: CanvasRenderingContext2D, shotT: number, t: number) {
  const clockSweep = clamp01((shotT - 0.6) / 3.0);
  const crossedMidnight = clockSweep >= 3 / 7;
  const flashAge = crossedMidnight ? shotT - (0.6 + (3 / 7) * 3.0) : -1;
  const naiveT = easeOutCubic((shotT - 3.6) / 0.85);
  const naiveStruck = shotT >= 4.7;
  const pinDrop = clamp01((shotT - 5.4) / 0.7);
  const anchored = shotT >= 6.1;
  const lockCount = anchored
    ? Math.min(10, Math.max(1, Math.floor(((shotT - 6.1) / 1.4) * 10) + 1))
    : 0;

  drawObservatoryHeader(
    ctx,
    "03B · ZOOMED INSIDE 00:00 UTC · SCD TYPE 2",
    "A User Chat Crossed Midnight — Who Gets the Blame?",
    "Maya started chatting at 23:57 under v1; v2 rolled out at 00:00 while her request was mid-flight",
    anchored
      ? { text: `${lockCount} / 10 LOCKED v1`, bg: C_EMERALD_BG, border: "#98d2be", fg: C_EMERALD }
      : { text: "MIDNIGHT BOUNDARY", bg: C_GOLD_BG, border: "#e2be79", fg: C_GOLD }
  );

  // --- FULL-STAGE SPLIT TERRITORY (v1 before 00:00 | v2 after 00:00) ---
  const sx = 48;
  const sy = 132;
  const sw = 1184;
  const sh = 450;
  const midX = sx + sw * 0.5;

  ctx.save();
  fillRoundRect(ctx, sx, sy, sw * 0.5, sh, 10, "#e9f5f9", "#8cc7d8", 1.3);
  fillRoundRect(ctx, midX, sy, sw * 0.5, sh, 10, "#fcedec", "#e49d98", 1.3);

  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("BEFORE 00:00 UTC · PROMPT v1 TERRITORY", sx + 24, sy + 26);

  ctx.textAlign = "right";
  ctx.fillStyle = C_RED;
  ctx.fillText("AFTER 00:00 UTC · PROMPT v2 TERRITORY", sx + sw - 24, sy + 26);
  ctx.textAlign = "left";

  // Dashed vertical midnight seam
  ctx.strokeStyle = C_NAVY;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(midX, sy + 10);
  ctx.lineTo(midX, sy + sh - 10);
  ctx.stroke();
  ctx.setLineDash([]);

  // --- LARGE TOP-CENTER ANALOG WALL CLOCK STRADDLING 00:00 ---
  const ccx = midX;
  const ccy = 216;
  const cr = 64;
  ctx.fillStyle = C_PAPER;
  ctx.strokeStyle = C_NAVY;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ccx, ccy, cr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const startAng = -Math.PI / 2 - (3 / 60) * Math.PI * 2;
  const midAng = -Math.PI / 2;
  const minsFromMid = lerp(-3, 4, clockSweep);
  const minAng = -Math.PI / 2 + (minsFromMid / 60) * Math.PI * 2;

  if (clockSweep > 0.01) {
    ctx.fillStyle = "rgba(12, 113, 140, 0.22)";
    ctx.beginPath();
    ctx.moveTo(ccx, ccy);
    ctx.arc(ccx, ccy, cr - 5, startAng, Math.min(midAng, minAng));
    ctx.closePath();
    ctx.fill();
    if (crossedMidnight) {
      ctx.fillStyle = "rgba(199, 52, 43, 0.24)";
      ctx.beginPath();
      ctx.moveTo(ccx, ccy);
      ctx.arc(ccx, ccy, cr - 5, midAng, minAng);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (flashAge >= 0 && flashAge < 1.3) {
    const fp = flashAge / 1.3;
    ctx.strokeStyle = `rgba(199, 52, 43, ${1 - fp})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ccx, ccy, cr + fp * 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let h = 0; h < 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const rIn = h % 3 === 0 ? cr - 12 : cr - 7;
    ctx.strokeStyle = h === 0 ? C_RED : C_SLATE;
    ctx.lineWidth = h === 0 ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.moveTo(ccx + Math.cos(ang) * rIn, ccy + Math.sin(ang) * rIn);
    ctx.lineTo(ccx + Math.cos(ang) * (cr - 2), ccy + Math.sin(ang) * (cr - 2));
    ctx.stroke();
  }

  ctx.strokeStyle = C_NAVY;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(ccx, ccy);
  ctx.lineTo(ccx + Math.cos(-Math.PI / 2 - 0.04) * 30, ccy + Math.sin(-Math.PI / 2 - 0.04) * 30);
  ctx.stroke();

  ctx.strokeStyle = crossedMidnight ? C_RED : C_ICE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ccx, ccy);
  ctx.lineTo(ccx + Math.cos(minAng) * 48, ccy + Math.sin(minAng) * 48);
  ctx.stroke();
  ctx.fillStyle = C_NAVY;
  ctx.beginPath();
  ctx.arc(ccx, ccy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const dMin = Math.floor(minsFromMid + 0.0001);
  const hh = dMin < 0 ? "23" : "00";
  const mm = dMin < 0 ? String(60 + dMin).padStart(2, "0") : String(dMin).padStart(2, "0");
  drawPill(
    ctx,
    ccx - 54,
    294,
    `${hh}:${mm} UTC`,
    C_PAPER,
    crossedMidnight ? C_RED : C_NAVY,
    crossedMidnight ? C_RED : C_NAVY
  );

  // --- HERO PROP: MAYA'S CROSS-MIDNIGHT SESSION CAPSULE ---
  const capX = 330;
  const capY = 368;
  const capFullW = 620; // spans 330 -> 950 across 640!
  const capW = lerp(210, capFullW, clockSweep);

  ctx.save();
  ctx.shadowColor = "rgba(16, 36, 56, 0.14)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  fillRoundRect(
    ctx,
    capX,
    capY,
    capW,
    58,
    29,
    C_PAPER,
    anchored ? C_EMERALD : C_NAVY,
    anchored ? 2.6 : 2
  );
  ctx.restore();

  ctx.save();
  roundRect(ctx, capX + 3, capY + 2, capW - 6, 54, 27);
  ctx.clip();
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("Maya · Q3 refund chat  |  started 23:57 (v1)  ->  ended 00:04", capX + 36, capY + 29.5);
  ctx.restore();

  // --- BEAT 1: NAIVE JOIN GRABBER FROM v2 + WRONG STAMP ---
  if (naiveT > 0) {
    const startPtX = capX + capW - 22;
    const startPtY = capY + 58;
    const endPtX = 1040;
    const endPtY = 510;
    const hookPt = cubicPoint(startPtX, startPtY, startPtX + 20, startPtY + 50, endPtX - 60, endPtY - 10, endPtX, endPtY, naiveT);

    ctx.save();
    ctx.globalAlpha = anchored ? 0.42 : 1;
    ctx.strokeStyle = C_RED;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(startPtX, startPtY);
    ctx.lineTo(hookPt[0], hookPt[1]);
    ctx.stroke();
    ctx.setLineDash([]);

    fillRoundRect(ctx, 840, 494, 344, 62, 8, C_PAPER, C_RED, 1.8);
    ctx.font = `700 11.5px ${FONT_MONO}`;
    ctx.fillStyle = C_RED;
    ctx.fillText('Naive join: "Ended at 00:04 -> blame v2!"', 858, 525);

    if (naiveStruck) {
      const stampP = easeOutBack(clamp01((shotT - 4.7) / 0.35));
      ctx.save();
      ctx.translate(1012, 496);
      ctx.rotate(-0.08);
      ctx.scale(stampP, stampP);
      fillRoundRect(ctx, -124, -18, 248, 36, 5, C_RED_BG, C_RED, 2.2);
      ctx.textAlign = "center";
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.fillStyle = C_RED;
      ctx.fillText("✗ WRONG · STARTED ON v1", 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }

  // --- BEAT 2: PHYSICAL SCD2 ANCHOR + CHAIN ON 23:57 START_TIME ---
  if (pinDrop > 0) {
    const pinX = capX + 24;
    const dropY = lerp(capY - 58, capY + 24, easeOutBack(pinDrop));

    if (anchored) {
      const lockAge = shotT - 6.1;
      const tetherX = lerp(pinX, 146, clamp01(lockAge / 0.5));
      // Linked iron chain rings pulling Maya's session back into v1
      ctx.strokeStyle = C_EMERALD;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(pinX, capY + 29);
      ctx.lineTo(tetherX, capY + 29);
      ctx.stroke();
      for (let cx = pinX - 18; cx >= tetherX + 8; cx -= 18) {
        fillRoundRect(ctx, cx - 6, capY + 25, 12, 8, 4, C_PAPER, C_EMERALD, 1.5);
      }

      if (lockAge < 1.5) {
        const lp = lockAge / 1.5;
        ctx.strokeStyle = `rgba(22, 124, 90, ${1 - lp})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pinX, capY + 29, 12 + lp * 36, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 10 Session Chips clicking into the v1 Anchor Tray
      fillRoundRect(ctx, 84, 488, 396, 74, 8, C_PAPER, C_EMERALD, 2);
      ctx.font = `700 11.5px ${FONT_MONO}`;
      ctx.fillStyle = C_EMERALD;
      ctx.fillText(`SCD2 Anchor: ${lockCount} / 10 cross-midnight chats locked v1`, 102, 509);
      for (let c = 0; c < 10; c++) {
        const chipLocked = c < lockCount;
        fillRoundRect(
          ctx,
          102 + c * 36,
          524,
          30,
          24,
          4,
          chipLocked ? C_EMERALD_BG : C_TINT,
          chipLocked ? C_EMERALD : C_RULE,
          chipLocked ? 1.4 : 1
        );
        ctx.font = `700 10px ${FONT_MONO}`;
        ctx.fillStyle = chipLocked ? C_EMERALD : C_MUTED;
        ctx.textAlign = "center";
        ctx.fillText(chipLocked ? "v1" : String(c + 1), 117 + c * 36, 536.5);
      }
      ctx.textAlign = "left";
    }

    // Drawn marine Anchor shape at pinX
    ctx.strokeStyle = C_EMERALD;
    ctx.fillStyle = C_EMERALD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pinX, dropY - 18, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pinX, dropY - 12);
    ctx.lineTo(pinX, dropY + 12);
    ctx.moveTo(pinX - 10, dropY - 4);
    ctx.lineTo(pinX + 10, dropY - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pinX, dropY + 2, 13, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // --- BOTTOM TAKEAWAY STRIP ---
  fillRoundRect(ctx, 48, 604, 576, 112, 10, C_RED_BG, "#e49d98", 1.2);
  ctx.font = `700 11.5px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("NAIVE CURRENT-STATE JOIN (is_current = true)", 72, 634);
  ctx.font = `500 13.5px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("Looks at latest prompt version and frames v2 for v1 chats.", 72, 668);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Metric drift audit fails under concurrent rollout.", 72, 694);

  fillRoundRect(
    ctx,
    656,
    604,
    576,
    112,
    10,
    C_EMERALD_BG,
    anchored ? C_EMERALD : "#98d2be",
    anchored ? 2 : 1.3
  );
  ctx.font = `700 11.5px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("PANFLOW SCD TYPE 2 + FINANCIAL RECONCILIATION", 680, 634);
  ctx.font = `600 13.5px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("Locks every session to its start_time prompt version.", 680, 668);
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  const dotPulse = Math.sin(t * 4) * 0.15 + 0.85;
  ctx.globalAlpha = dotPulse;
  ctx.fillText("✓ |SUM(sessions) - SUM(spans)| <= 1e-6 ($174.140132) PASS", 680, 694);
  ctx.restore();
}

function renderAct2(ctx: CanvasRenderingContext2D, t: number) {
  const localT = t - 22.5;
  // Transition window: 7.2s -> 8.2s zooms smoothly from Shot 3A's midnight line into Shot 3B
  const zoomT = easeInOutCubic((localT - 7.2) / 1.0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
  ctx.clip();

  if (zoomT < 1) {
    ctx.save();
    const focusX = 606;
    const focusY = 500;
    ctx.globalAlpha = 1 - zoomT;
    ctx.translate(focusX, focusY);
    ctx.scale(1 + zoomT * 0.48, 1 + zoomT * 0.48);
    ctx.translate(-focusX, -focusY);
    drawAct2ShotA(ctx, localT, t);
    ctx.restore();
  }

  if (zoomT > 0) {
    ctx.save();
    ctx.globalAlpha = zoomT;
    const enterScale = lerp(0.93, 1, zoomT);
    ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.5);
    ctx.scale(enterScale, enterScale);
    ctx.translate(-LOGICAL_W * 0.5, -LOGICAL_H * 0.5);
    drawAct2ShotB(ctx, Math.max(0, localT - 7.4), t);
    ctx.restore();
  }

  ctx.restore();
}

// ===========================================================================
// ACT 3: Two-Shot Gold RL Flywheel & Horizontal Engine Dock Pan (40.0 -> 58.0s)
// ===========================================================================
function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1
) {
  if (alpha <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
  ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
  ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
  ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFacetedNugget(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Drop shadow inside wet pan
  ctx.fillStyle = "rgba(16, 26, 36, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 5, 11, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Beveled irregular gold body
  ctx.beginPath();
  ctx.moveTo(-10, 1);
  ctx.lineTo(-7, -7);
  ctx.lineTo(2, -9);
  ctx.lineTo(10, -3);
  ctx.lineTo(8, 5);
  ctx.lineTo(-3, 7);
  ctx.closePath();
  const ng = ctx.createLinearGradient(-10, -9, 10, 7);
  ng.addColorStop(0, "#fff0a8");
  ng.addColorStop(0.45, "#e7a428");
  ng.addColorStop(1, "#9b6007");
  ctx.fillStyle = ng;
  ctx.fill();
  ctx.strokeStyle = "#7a4904";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Top bright crystalline facet
  ctx.beginPath();
  ctx.moveTo(-6, -5);
  ctx.lineTo(2, -7.5);
  ctx.lineTo(6, -2);
  ctx.lineTo(-1, 0);
  ctx.closePath();
  ctx.fillStyle = "#fff7c8";
  ctx.fill();

  ctx.restore();
}

function drawAct3ShotA(ctx: CanvasRenderingContext2D, shotT: number, t: number) {
  const cycleT = shotT % 8.8;
  const pourT = clamp01(cycleT / 1.8);
  const swirlActive = cycleT >= 1.2 && cycleT < 4.5;
  const swirlStrength = swirlActive
    ? Math.sin(clamp01((cycleT - 1.2) / 3.3) * Math.PI)
    : 0;
  const swirlPhase = cycleT * 7.2;
  const panOffX = Math.cos(swirlPhase) * 10 * swirlStrength;
  const panOffY = Math.sin(swirlPhase) * 3.5 * swirlStrength;
  const panTilt = Math.sin(swirlPhase) * 0.055 * swirlStrength;

  const washT = clamp01((cycleT - 1.9) / 2.2);
  const goldSettled = clamp01((cycleT - 2.6) / 1.4);
  const goldPop = easeOutBack((cycleT - 3.5) / 0.55);
  const sheenP = clamp01((cycleT - 4.1) / 0.85);
  const ingotTravel = easeOutCubic((cycleT - 5.1) / 1.4);
  const upgraded = cycleT >= 6.2 || shotT >= 6.2;
  const returnPulse = clamp01((cycleT - 6.4) / 2.2);

  drawObservatoryHeader(
    ctx,
    "04A · PANNING FOR SIGNAL · THE RL FLYWHEEL",
    "Wash Away 98% Routine Noise — Keep Pure Training Gold",
    "Pour noisy production traces into the riffled pan: routine logs spill out, failed -> fixed nuggets remain",
    upgraded
      ? { text: "AGENT UPGRADED -> v3", bg: C_EMERALD_BG, border: "#98d2be", fg: C_EMERALD }
      : { text: "PANNING TRACES FOR GOLD", bg: C_GOLD_BG, border: "#e2be79", fg: C_GOLD }
  );

  // --- STAGE 1 (LEFT): Noisy Production Trace Stream (Continuity from Act 1!) ---
  fillRoundRect(ctx, 48, 136, 328, 456, 10, C_PAPER, C_RULE, 1.3);
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("1 · RAW PRODUCTION STREAM", 68, 162);
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.fillStyle = C_MUTED;
  ctx.fillText("98% routine chatter + rare gold:", 68, 186);

  // Routine noise pebbles badge
  fillRoundRect(ctx, 68, 208, 288, 56, 7, C_TINT, C_RULE, 1);
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("98% Routine OK spans (gravel)", 84, 228);
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_MUTED;
  ctx.fillText("healthcheck, low-value chit-chat...", 84, 248);

  // Maya's error -> fix ore
  fillRoundRect(ctx, 68, 280, 288, 126, 8, C_RED_BG, "#e49d98", 1.5);
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("TURN 1 · CRASHED (ORE)", 86, 302);
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("SELECT refnd_rt", 86, 334);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("✗ ToolSchemaValidationError · sp_402", 86, 370);

  fillRoundRect(ctx, 68, 422, 288, 126, 8, C_EMERALD_BG, "#98d2be", 1.5);
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("TURN 2 · SELF-FIXED (GOLD)", 86, 444);
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("SELECT refund_rate", 86, 476);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("✓ Verified 4.2% OK · sp_404", 86, 512);

  ctx.font = `500 11.5px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("All mixed together in raw.spans_clean.", 68, 570);

  // --- WATER SPOUT POURING STAGE 1 -> 2.5D GOLD-PANNING BASIN ---
  ctx.strokeStyle = "rgba(14, 134, 168, 0.35)";
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(376, 238);
  ctx.bezierCurveTo(430, 210, 476, 200, 528, 228);
  ctx.stroke();
  ctx.lineCap = "butt";

  // Flowing ore specks & gravel pouring down water spout
  if (cycleT < 2.2) {
    for (let i = 0; i < 4; i++) {
      const pu = clamp01(pourT * 1.3 - i * 0.18);
      if (pu <= 0 || pu >= 1) continue;
      const pt = cubicPoint(376, 238, 430, 210, 476, 200, 528, 228, pu);
      if (i === 1 || i === 3) {
        drawFacetedNugget(ctx, pt[0], pt[1], 0.55);
      } else {
        ctx.fillStyle = "#8a99a8";
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --- STAGE 2 (CENTER): 2.5D RIBBED GOLD-PANNING BASIN & TICKET ---
  fillRoundRect(ctx, 424, 136, 424, 456, 10, C_PAPER, C_GOLD, 1.6);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_GOLD;
  ctx.fillText("2 · PANFLOW GOLD-PANNING BASIN", 446, 162);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("grpo_preference_pairs.sql", 446, 182);

  // Physical 2.5D Gold-Panning Dish
  const panCx = 636 + panOffX;
  const panCy = 248 + panOffY;
  const panRx = 146;
  const panRy = 46;

  ctx.save();
  ctx.translate(panCx, panCy);
  ctx.rotate(panTilt);

  // Soft cast shadow beneath dish
  ctx.fillStyle = "rgba(16, 36, 56, 0.14)";
  ctx.beginPath();
  ctx.ellipse(0, 26, panRx - 6, panRy - 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer conical metal rim & sloping wall
  ctx.beginPath();
  ctx.ellipse(0, 14, panRx * 0.72, panRy * 0.68, 0, 0, Math.PI);
  ctx.lineTo(-panRx, 0);
  ctx.ellipse(0, 0, panRx, panRy, 0, Math.PI, 0, true);
  ctx.closePath();
  const outerGrad = ctx.createLinearGradient(-panRx, 0, panRx, 26);
  outerGrad.addColorStop(0, "#233648");
  outerGrad.addColorStop(0.5, "#3d556b");
  outerGrad.addColorStop(1, "#1b2a38");
  ctx.fillStyle = outerGrad;
  ctx.fill();
  ctx.strokeStyle = "#162432";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Outer specular upper rim highlight
  const rimGrad = ctx.createLinearGradient(-panRx, -panRy, panRx, panRy);
  rimGrad.addColorStop(0, "#668098");
  rimGrad.addColorStop(0.5, "#31475c");
  rimGrad.addColorStop(1, "#526a82");
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, panRx, panRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1a2a38";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner metallic depression (clipped for swirling water & riffles)
  const inRx = panRx - 11;
  const inRy = panRy - 6;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 2, inRx, inRy, 0, 0, Math.PI * 2);
  ctx.clip();

  const innerGrad = ctx.createRadialGradient(0, -10, 12, 0, 8, inRx);
  innerGrad.addColorStop(0, "#213242");
  innerGrad.addColorStop(0.75, "#374d62");
  innerGrad.addColorStop(1, "#4e677e");
  ctx.fillStyle = innerGrad;
  ctx.fillRect(-inRx, -inRy, inRx * 2, inRy * 2 + 12);

  // 3 Concentric Ribbed Gold-Panning Riffles along lower front wall
  [0.86, 0.72, 0.58].forEach((f, idx) => {
    ctx.strokeStyle = idx === 1 ? "rgba(247, 223, 156, 0.45)" : "rgba(195, 214, 232, 0.32)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 5 + idx * 3, inRx * f, inRy * f, 0, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.stroke();
  });

  // Swirling translucent river water inside basin
  const waterSpin = swirlPhase * 0.45;
  ctx.fillStyle = "rgba(16, 148, 184, 0.30)";
  ctx.beginPath();
  ctx.ellipse(Math.cos(swirlPhase) * 6, 4 + Math.sin(swirlPhase) * 2, inRx - 4, inRy - 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated water foam current crescents
  ctx.strokeStyle = "rgba(232, 248, 255, 0.52)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 3, inRx * 0.76, inRy * 0.72, 0, waterSpin, waterSpin + 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 4, inRx * 0.5, inRy * 0.46, 0, waterSpin + 2.8, waterSpin + 4.0);
  ctx.stroke();

  // Heavy 24K Gold Nuggets trapped behind the front riffles!
  if (goldSettled > 0) {
    const nugS = easeOutBack(clamp01(goldSettled * 1.4));
    drawFacetedNugget(ctx, -26, 20, 0.92 * nugS);
    drawFacetedNugget(ctx, 22, 18, 1.02 * nugS);
  }

  ctx.restore(); // end pan interior clip

  // Rim front highlight line
  ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, panRx - 1, panRy - 1, 0, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  ctx.restore(); // end pan transform

  // --- PHYSICAL NOISE WASH-OUT OVER LOWER RIM (Spills grey pebbles + droplets!) ---
  if (washT > 0 && washT < 1) {
    const spillBaseX = panCx + 18;
    const spillBaseY = panCy + panRy - 4;
    for (let p = 0; p < 7; p++) {
      const pu = clamp01(washT * 1.35 - p * 0.08);
      if (pu <= 0 || pu >= 1) continue;
      const sx = spillBaseX + (p - 3) * 24 + Math.sin(p * 2.1) * 8 + pu * (p - 3) * 8;
      const sy = spillBaseY + pu * 58 + (p % 2) * 8;
      ctx.save();
      ctx.globalAlpha = (1 - pu) * 0.9;
      ctx.fillStyle = p % 2 === 0 ? "#8a99a8" : "#7cc4d9";
      ctx.beginPath();
      if (p % 2 === 0) {
        ctx.ellipse(sx, sy, 4.8, 3.4, p, 0, Math.PI * 2);
      } else {
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle wash-out caption pill right below the pan rim
  drawPill(
    ctx,
    514,
    306,
    goldSettled > 0.6 ? "98% noise washed out · 2 gold nuggets left" : "swirling out routine gravel...",
    C_TINT,
    C_RULE,
    C_SLATE,
    `600 10px ${FONT_MONO}`,
    10,
    22
  );

  // Crisp 4-Point Specular Gold Stars on the trapped nuggets!
  if (goldSettled > 0.5) {
    const twinkle = 0.55 + 0.45 * Math.sin(t * 7);
    drawFourPointStar(ctx, panCx - 26, panCy + 14, 11 * twinkle, "#ffffff", twinkle);
    drawFourPointStar(ctx, panCx + 22, panCy + 12, 13 * twinkle, "#fff3b0", twinkle);
  }

  // --- EXTRACTED GOLD PREFERENCE TICKET (Lower Center) ---
  const ticketScale = goldPop > 0 ? goldPop : 0.95;
  ctx.save();
  ctx.translate(636, 464);
  ctx.scale(ticketScale, ticketScale);
  fillRoundRect(ctx, -184, -110, 368, 220, 10, C_GOLD_BG, C_GOLD, 2);

  if (sheenP > 0 && sheenP < 1) {
    ctx.save();
    roundRect(ctx, -183, -109, 366, 218, 9);
    ctx.clip();
    const sx = lerp(-240, 240, sheenP);
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.beginPath();
    ctx.moveTo(sx, -112);
    ctx.lineTo(sx + 56, -112);
    ctx.lineTo(sx + 10, 112);
    ctx.lineTo(sx - 46, 112);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = "left";
  ctx.font = `700 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_GOLD;
  ctx.fillText("PURE GOLD TICKET · s3://grpo_pairs/", -164, -84);

  fillRoundRect(ctx, -164, -62, 328, 52, 6, C_PAPER, "#e49d98", 1.2);
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("REJECTED NUGGET (sp_402)", -150, -44);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("SELECT refnd_rt", -150, -24);

  fillRoundRect(ctx, -164, 2, 328, 52, 6, C_PAPER, "#98d2be", 1.2);
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("CHOSEN NUGGET (sp_404)", -150, 20);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("SELECT refund_rate", -150, 40);

  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Parquet Index + Iceberg Tag (TRL / verl)", -164, 82);
  ctx.restore();

  // Connector Stage 2 -> Stage 3 + Launching Faceted Gold Ingot!
  ctx.strokeStyle = C_GOLD;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(848, 364);
  ctx.lineTo(896, 364);
  ctx.stroke();

  if (cycleT >= 5.1 && cycleT < 6.6) {
    const bx = lerp(822, 922, ingotTravel);
    drawGoldIngot(ctx, bx, 364, 94, 34, "GRPO GOLD");
  }

  // --- STAGE 3 (RIGHT): Next-Gen Policy Upgrade ---
  fillRoundRect(
    ctx,
    896,
    136,
    336,
    456,
    10,
    upgraded ? C_EMERALD_BG : C_PAPER,
    upgraded ? C_EMERALD : C_RULE,
    upgraded ? 2 : 1.3
  );
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = upgraded ? C_EMERALD : C_SLATE;
  ctx.fillText("3 · POST-TRAIN NEXT MODEL", 918, 162);
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.fillStyle = C_MUTED;
  ctx.fillText("Refine Qwen3 on pure nuggets:", 918, 186);

  fillRoundRect(ctx, 918, 224, 292, 114, 8, C_PAPER, "#e49d98", 1.2);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("BEFORE (v2 FROM ACT 3)", 938, 250);
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("22% errors", 938, 294);

  fillRoundRect(
    ctx,
    918,
    368,
    292,
    190,
    8,
    C_PAPER,
    upgraded ? C_EMERALD : C_RULE,
    upgraded ? 2 : 1.2
  );
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = upgraded ? C_EMERALD : C_MUTED;
  ctx.fillText(upgraded ? "✓ AFTER GRPO RL (v3)" : "TRAINING GRPO...", 938, 396);
  ctx.font = `700 36px ${FONT_MONO}`;
  ctx.fillStyle = upgraded ? C_EMERALD : C_SLATE;
  ctx.fillText(upgraded ? "3% errors" : "...", 938, 446);
  ctx.font = `500 12.5px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(upgraded ? "Agent learns schema check!" : "Updating LoRA weights", 938, 496);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Deploys back to prod ->", 938, 526);

  // --- BOTTOM FLYWHEEL RETURN ARCH (Closes loop Right -> Left!) ---
  fillRoundRect(ctx, 48, 616, 1184, 96, 10, C_GOLD_BG, "#e2be79", 1.4);
  ctx.strokeStyle = C_GOLD;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(1062, 592);
  ctx.lineTo(1062, 650);
  ctx.lineTo(212, 650);
  ctx.lineTo(212, 592);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(202, 608);
  ctx.lineTo(212, 592);
  ctx.lineTo(222, 608);
  ctx.stroke();

  const retX = lerp(1050, 224, returnPulse > 0 ? returnPulse : (t * 0.25) % 1);
  ctx.fillStyle = C_GOLD;
  ctx.beginPath();
  ctx.arc(retX, 650, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(
    "CLOSED DATA FLYWHEEL:  Better v3 runs in production -> panflow pans tougher failures -> continuous RL",
    640,
    686
  );
  ctx.restore();
}

function drawAct3ShotB(ctx: CanvasRenderingContext2D, shotT: number, t: number) {
  const duckP = easeOutCubic((shotT - 0.5) / 0.55);
  const duckDone = shotT >= 1.05;
  const sparkJvmP = clamp01((shotT - 0.5) / 2.2);
  const sparkQueryP = clamp01((shotT - 2.7) / 1.8);
  const sparkDone = shotT >= 4.5;
  const parityLocked = shotT >= 4.6;
  const pruneCycle = clamp01((shotT - 4.4) / 3.6);

  drawObservatoryHeader(
    ctx,
    "04B · ZERO-COPY ARCHITECTURE · SIMPLE vs CLUSTER",
    "One Iceberg Vault — Simple Laptop Speed or Cluster Scale",
    "Plug a lightweight single-process laptop (DuckDB) or heavy distributed Spark cluster into the exact same files",
    parityLocked
      ? { text: "$0.00 DIFF · PARITY LOCKED", bg: C_EMERALD_BG, border: "#98d2be", fg: C_EMERALD }
      : { text: "ZERO DATA COPY", bg: C_ICE_BG, border: "#8cc7d8", fg: C_ICE }
  );

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // --- TOP CENTER 3D ICEBERG STORAGE VAULT (With 3 Ice Cubes + 2 Sockets) ---
  fillRoundRect(ctx, 290, 126, 700, 86, 10, C_ICE_BG, C_ICE, 1.8);
  [316, 354, 392].forEach((ix) => {
    drawBeveledIceCube(ctx, ix, 148, 28, 38, "#ffffff", "#e9f8fd", C_ICE);
  });
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText("MINIO + ICEBERG REST VAULT  (ONE SHARED STORAGE)", 444, 156);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText("100,000 OTel spans stored once · $174.140132 USD", 444, 184);

  // Brass plug sockets at bottom rim
  fillRoundRect(ctx, 408, 206, 24, 10, 3, C_GOLD_LIGHT, C_GOLD, 1.2);
  fillRoundRect(ctx, 848, 206, 24, 10, 3, C_GOLD_LIGHT, C_GOLD, 1.2);

  // Plug-in cables down to Simple Laptop (left) & Distributed Cluster (right)
  ctx.strokeStyle = C_EMERALD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(420, 216);
  ctx.lineTo(310, 250);
  ctx.stroke();

  ctx.strokeStyle = C_INDIGO;
  ctx.beginPath();
  ctx.moveTo(860, 216);
  ctx.lineTo(970, 250);
  ctx.stroke();

  const pPulse = (t * 1.3) % 1;
  ctx.fillStyle = C_EMERALD;
  ctx.beginPath();
  ctx.arc(lerp(420, 310, pPulse), lerp(216, 250, pPulse), 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C_INDIGO;
  ctx.beginPath();
  ctx.arc(lerp(860, 970, (pPulse + 0.5) % 1), lerp(216, 250, (pPulse + 0.5) % 1), 4.5, 0, Math.PI * 2);
  ctx.fill();

  // --- LEFT BAY: SIMPLE ARCHITECTURE (Single Laptop silhouette · DuckDB) ---
  fillRoundRect(
    ctx,
    48,
    250,
    524,
    202,
    10,
    C_EMERALD_BG,
    duckDone ? C_EMERALD : "#98d2be",
    duckDone ? 2 : 1.4
  );
  ctx.font = `700 11.5px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("SIMPLE · SINGLE LAPTOP (DUCKDB · ZERO-JVM)", 72, 276);
  if (duckDone) drawPill(ctx, 474, 264, "DONE ✓", C_PAPER, C_EMERALD, C_EMERALD);

  // Physical Sleek Laptop Silhouette
  fillRoundRect(ctx, 78, 304, 182, 106, 6, "#182b3a", "#3a566b", 1.8); // outer screen lid
  fillRoundRect(ctx, 86, 312, 166, 90, 3, "#ffffff", "#98d2be", 1); // crisp white screen
  fillRoundRect(ctx, 64, 410, 210, 12, 5, "#b7c6d4", "#5c748a", 1.2); // aluminum deck
  ctx.fillStyle = "#5c748a";
  ctx.fillRect(146, 410, 46, 4); // trackpad notch

  // Inside Laptop Screen
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("> SELECT SUM(cost)", 96, 332);
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(duckDone ? "$174.140132" : "scanning...", 96, 358);
  fillRoundRect(ctx, 96, 376, 146, 10, 5, C_TINT, C_RULE, 1);
  fillRoundRect(ctx, 96, 376, Math.max(12, 146 * duckP), 10, 5, C_EMERALD);

  // Right metrics beside Laptop
  ctx.font = `700 38px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(duckDone ? "97.10 ms" : `${Math.round(duckP * 97)} ms`, 294, 336);
  ctx.font = `600 12.5px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("1 lightweight process, zero JVM.", 294, 374);
  ctx.font = `500 11.5px ${FONT_MONO}`;
  ctx.fillStyle = C_EMERALD;
  ctx.fillText("Best for fast dbt & dev loops", 294, 402);

  // --- RIGHT BAY: COMPLEX ARCHITECTURE (JVM Gears + 4 Worker Blades · PySpark) ---
  fillRoundRect(
    ctx,
    708,
    250,
    524,
    202,
    10,
    C_INDIGO_BG,
    sparkDone ? C_INDIGO : "#b0b9f0",
    sparkDone ? 2 : 1.4
  );
  ctx.font = `700 11.5px ${FONT_MONO}`;
  ctx.fillStyle = C_INDIGO;
  ctx.fillText("CLUSTER SCALE · PYSPARK (JVM + WORKERS)", 732, 276);
  if (sparkDone) drawPill(ctx, 1134, 264, "DONE ✓", C_PAPER, C_INDIGO, C_INDIGO);

  // Physical Cluster Machinery Diagram (JVM Gears -> 4 Worker Server Blades)
  const gearColor = sparkQueryP > 0 ? "#8b98f0" : "#e3ba68";
  const gearStroke = sparkQueryP > 0 ? C_INDIGO : C_GOLD;
  const gearSpin = shotT * 2.2;
  drawGear(ctx, 768, 344, 26, 20, 10, gearSpin, gearColor, gearStroke);
  drawGear(ctx, 812, 370, 18, 13, 8, -gearSpin * 1.25 + 0.3, gearColor, gearStroke);
  ctx.font = `600 9.5px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.textAlign = "center";
  ctx.fillText("JVM Driver", 786, 412);
  ctx.textAlign = "left";

  // Bus lines to 4 Parallel Worker Blades
  ctx.strokeStyle = sparkQueryP > 0 ? C_INDIGO : C_MUTED;
  ctx.lineWidth = 1.6;
  for (let w = 0; w < 4; w++) {
    const col = w % 2;
    const row = Math.floor(w / 2);
    const wx = 868 + col * 62;
    const wy = 312 + row * 44;
    ctx.beginPath();
    ctx.moveTo(834, 356);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();

    fillRoundRect(ctx, wx, wy, 52, 32, 4, C_PAPER, sparkQueryP > 0 ? C_INDIGO : C_RULE, 1.3);
    // Activity LED on each server blade
    const ledOn = sparkQueryP > 0 && Math.sin(t * 10 + w * 1.4) > 0;
    ctx.fillStyle = sparkDone ? C_EMERALD : ledOn ? C_INDIGO : "#cbd5e1";
    ctx.beginPath();
    ctx.arc(wx + 11, wy + 16, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 10px ${FONT_MONO}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText(`W${w + 1}`, wx + 22, wy + 16.5);
  }
  ctx.font = `600 9.5px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.textAlign = "center";
  ctx.fillText("4 Executor Nodes", 926, 412);
  ctx.textAlign = "left";

  // Right Metrics & 2-stage bar beside Cluster Machinery
  const sparkSec = sparkJvmP * 3.0 + sparkQueryP * 2.49;
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(sparkDone ? "5,492 ms" : `${(sparkSec * 1000).toFixed(0)} ms`, 1012, 324);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText(
    sparkDone
      ? "Compaction clean (0 failed)"
      : sparkQueryP > 0
        ? "4 workers aggregating..."
        : "Booting JVM (3,002 ms)...",
    1012,
    358
  );
  fillRoundRect(ctx, 1012, 378, 198, 14, 7, C_PAPER, C_RULE, 1);
  if (sparkJvmP > 0) {
    const jvmW = 198 * 0.54 * sparkJvmP;
    fillRoundRect(ctx, 1012, 378, Math.max(10, jvmW), 14, 7, "#b58d3d");
    if (sparkQueryP > 0) {
      fillRoundRect(ctx, 1012 + jvmW - 2, 378, 198 * 0.46 * sparkQueryP + 2, 14, 7, C_INDIGO);
    }
  }
  ctx.font = `500 11px ${FONT_SANS}`;
  ctx.fillStyle = C_INDIGO;
  ctx.fillText("TB scale + Iceberg compaction", 1012, 412);

  // Center Parity Bridge between Bays
  ctx.strokeStyle = parityLocked ? C_EMERALD : C_RULE;
  ctx.lineWidth = parityLocked ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(572, 352);
  ctx.lineTo(708, 352);
  ctx.stroke();
  drawPill(
    ctx,
    596,
    340,
    parityLocked ? "$0.00 DIFF" : "COMPARING",
    C_PAPER,
    parityLocked ? C_EMERALD : C_RULE,
    parityLocked ? C_EMERALD : C_MUTED
  );

  // --- BOTTOM FULL-WIDTH: PHYSICAL FILING DRAWERS + LASER SCANNER (D1..D14) ---
  fillRoundRect(ctx, 48, 470, 1184, 246, 10, C_PAPER, C_RULE, 1.3);
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText("14-DAY FILING DRAWER SCAN BENCHMARK (1,000,000 SPANS)", 74, 498);

  const pProg = clamp01(pruneCycle / 0.95);
  const pScanIdx = Math.floor(pProg * 14);
  const iceProg = clamp01(pruneCycle / 0.48);
  const iceScanHits = Math.floor(iceProg * 4);
  const targetDays = [8, 9, 10, 11]; // D9..D12 raised folders

  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Unpartitioned Parquet (reads every drawer D1..D14)", 74, 528);
  ctx.textAlign = "right";
  ctx.fillText(`${Math.min(14, pScanIdx)} / 14 days  ·  39.15 ms cold`, 1206, 528);
  ctx.textAlign = "left";

  for (let d = 0; d < 14; d++) {
    const dx = 74 + d * 62;
    const scanned = d < pScanIdx;
    fillRoundRect(
      ctx,
      dx,
      542,
      54,
      38,
      5,
      scanned ? "#7d90a5" : C_TINT,
      scanned ? C_SLATE : C_RULE,
      1.2
    );
    ctx.textAlign = "center";
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.fillStyle = scanned ? C_PAPER : C_MUTED;
    ctx.fillText(`D${d + 1}`, dx + 27, 561.5);
  }
  // Active slate laser scanner head on Row 1
  if (pProg > 0 && pProg < 1) {
    const lx = lerp(74, 74 + 13 * 62 + 54, pProg);
    ctx.strokeStyle = C_NAVY;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lx, 538);
    ctx.lineTo(lx, 584);
    ctx.stroke();
  }

  ctx.textAlign = "left";
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText("Partitioned Iceberg (only raised folders D9..D12 pulled)", 74, 614);
  ctx.textAlign = "right";
  ctx.fillStyle = C_EMERALD;
  ctx.fillText(`${Math.min(4, iceScanHits)} / 14 days  ·  23.51 ms cold (1.67x faster)`, 1206, 614);
  ctx.textAlign = "left";

  let hitSoFar = 0;
  for (let d = 0; d < 14; d++) {
    const dx = 74 + d * 62;
    const isTarget = targetDays.includes(d);
    const scanned = isTarget && hitSoFar < iceScanHits;
    if (isTarget) hitSoFar++;
    // Raised folder physical pop (-8px up!)
    const dy = isTarget ? 624 : 634;
    fillRoundRect(
      ctx,
      dx,
      dy,
      54,
      isTarget ? 48 : 42,
      5,
      scanned ? C_ICE : isTarget ? C_ICE_BG : "#f4f7fa",
      isTarget ? C_ICE : "#d8e2ec",
      isTarget ? 1.8 : 1
    );
    ctx.textAlign = "center";
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.fillStyle = scanned ? C_PAPER : isTarget ? C_ICE : C_MUTED;
    ctx.fillText(isTarget ? `D${d + 1}` : "SKIP", dx + 27, dy + (isTarget ? 24 : 21.5));
  }
  // Bright teal laser beam sweeping across ONLY D9..D12
  if (iceProg > 0 && iceProg < 1) {
    const lx = lerp(74 + 8 * 62, 74 + 11 * 62 + 54, iceProg);
    ctx.strokeStyle = C_ICE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 620);
    ctx.lineTo(lx, 676);
    ctx.stroke();
  }
  ctx.restore();
}

function renderAct3(ctx: CanvasRenderingContext2D, t: number) {
  const localT = t - 40.0;
  // Horizontal camera pan from Shot 4A to Shot 4B at localT = 8.8s -> 9.8s
  const panT = easeInOutCubic((localT - 8.8) / 1.0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
  ctx.clip();

  if (panT < 1) {
    ctx.save();
    ctx.translate(-panT * LOGICAL_W, 0);
    drawAct3ShotA(ctx, localT, t);
    ctx.restore();
  }

  if (panT > 0) {
    ctx.save();
    ctx.translate((1 - panT) * LOGICAL_W, 0);
    drawAct3ShotB(ctx, Math.max(0, localT - 9.0), t);
    ctx.restore();
  }

  ctx.restore();
}

// ===========================================================================
// ACT 4: Serene Editorial Closing Poster (58.0 -> 65.0s)
// ===========================================================================
function renderAct4(ctx: CanvasRenderingContext2D, t: number) {
  const localT = t - 58.0;
  const fade = easeOutCubic(localT / 0.85);
  const pulse = (localT * 0.42) % 1;

  ctx.save();
  ctx.globalAlpha = fade;

  // Bespoke Emblem on Left: Faceted Iceberg + Orbiting Gold Flywheel Ring
  const ex = 212;
  const ey = 258;
  ctx.save();
  ctx.translate(ex, ey);

  // Soft gold orbital ring
  ctx.rotate(localT * 0.25);
  ctx.strokeStyle = "#e2be79";
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Iceberg emblem diamond with crisp internal facets & waterline shimmer
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex, ey - 84);
  ctx.lineTo(ex + 66, ey - 8);
  ctx.lineTo(ex - 66, ey - 8);
  ctx.closePath();
  ctx.fillStyle = C_PAPER;
  ctx.strokeStyle = C_ICE;
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();

  // Inner ridge facet above water
  ctx.strokeStyle = "#9cd0de";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(ex, ey - 84);
  ctx.lineTo(ex - 12, ey - 32);
  ctx.lineTo(ex, ey - 8);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(ex - 66, ey - 4);
  ctx.lineTo(ex + 66, ey - 4);
  ctx.lineTo(ex + 42, ey + 86);
  ctx.lineTo(ex - 48, ey + 78);
  ctx.closePath();
  ctx.fillStyle = "#16506e";
  ctx.fill();

  // Inner crystalline submerged facet
  ctx.strokeStyle = "rgba(182, 236, 252, 0.32)";
  ctx.beginPath();
  ctx.moveTo(ex, ey - 4);
  ctx.lineTo(ex + 10, ey + 40);
  ctx.lineTo(ex - 12, ey + 82);
  ctx.stroke();

  // Subtle horizon waterline shimmer
  ctx.strokeStyle = C_ICE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(ex - 86, ey - 6);
  ctx.lineTo(ex + 86, ey - 6);
  ctx.stroke();
  ctx.restore();

  // Editorial Title & Thesis on Right
  ctx.font = `700 54px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("panflow", 388, 206);
  drawPill(ctx, 608, 194, "IN PROGRESS", C_GOLD_BG, "#e2be79", C_GOLD);

  ctx.font = `400 21px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("Turn messy LLM agent traces into clean analytics", 388, 266);
  ctx.fillText("and automated RL preference data.", 388, 296);

  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillStyle = C_MUTED;
  ctx.fillText(
    "Kafka (KRaft) · MinIO · Apache Iceberg · Polars · DuckDB · dbt-core · PySpark · Airflow 3",
    388,
    340
  );

  // Horizontal 4-Stop Story Journey Line
  const stops = [
    { label: "01 Trace Tree", sub: "OTel -> Kafka" },
    { label: "02 Sluice Gate", sub: "Polars + Iceberg" },
    { label: "03 SCD2 Watch", sub: "dbt + DuckDB" },
    { label: "04 RL Flywheel", sub: "GRPO Parquet" },
  ];
  const lineY = 448;
  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(140, lineY);
  ctx.lineTo(1140, lineY);
  ctx.stroke();

  // Glowing traveling pulse dot
  const pulseX = lerp(140, 1140, pulse);
  ctx.fillStyle = C_GOLD;
  ctx.beginPath();
  ctx.arc(pulseX, lineY, 6, 0, Math.PI * 2);
  ctx.fill();

  stops.forEach((st, idx) => {
    const sx = lerp(180, 1100, idx / 3);
    ctx.fillStyle = C_PAPER;
    ctx.strokeStyle = idx === 3 ? C_GOLD : C_ICE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, lineY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText(st.label, sx, lineY - 26);

    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = C_MUTED;
    ctx.fillText(st.sub, sx, lineY + 26);
  });

  // Spacious 4 Typographic Stat Callouts (thin top rule only, no boxes)
  const metrics = [
    { val: "100%", label: "Quarantine Recall", note: "0 dupes · 45m late OK", color: C_ICE },
    { val: "10 / 10", label: "Midnight SCD2 Lock", note: "+18% drift flagged", color: C_EMERALD },
    { val: "1.67x", label: "Cold Scan Pruning", note: "1M spans benchmarked", color: C_INDIGO },
    { val: "$0.00", label: "DuckDB / Spark Diff", note: "97 ms vs 5.49 s parity", color: C_GOLD },
  ];
  const colW = 266;
  const colGap = 40;
  metrics.forEach((m, i) => {
    const mx = 48 + i * (colW + colGap);
    const my = 548;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + colW, my);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 38px ${FONT_MONO}`;
    ctx.fillStyle = m.color;
    ctx.fillText(m.val, mx, my + 42);

    ctx.font = `600 14px ${FONT_SANS}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText(m.label, mx, my + 82);

    ctx.font = `500 11.5px ${FONT_MONO}`;
    ctx.fillStyle = C_MUTED;
    ctx.fillText(m.note, mx, my + 106);
  });

  ctx.restore();
}

export function createPanflowScene(
  canvas: HTMLCanvasElement,
  callbacks: PanflowSceneCallbacks
): PanflowSceneController | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let cssW = 800;
  let cssH = 500;
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  const updateSize = () => {
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(320, rect.width || canvas.parentElement?.clientWidth || 800);
    cssH = Math.max(200, rect.height || canvas.parentElement?.clientHeight || 500);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  };
  updateSize();

  const resizeObserver = new ResizeObserver(updateSize);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
  else resizeObserver.observe(canvas);

  let timelineTime = 0;
  let isPlaying = true;
  let lastAct: PanflowActIndex = 0;
  let lastNow = performance.now();
  let chaosTriggeredAt = -10;
  let rafId = 0;

  const drawFrame = (t: number, act: PanflowActIndex) => {
    const chaosAge = chaosTriggeredAt >= 0 ? Math.max(0, t - chaosTriggeredAt) : -1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sunlit cool observatory sky backdrop
    const bgGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.3,
      0,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.78
    );
    bgGrad.addColorStop(0, "#f5f8fc");
    bgGrad.addColorStop(1, "#e2ecf4");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Faint drafting ruler ticks along perimeter
    ctx.fillStyle = "rgba(16, 36, 56, 0.14)";
    for (let tx = 40; tx < cssW - 20; tx += 36) {
      ctx.fillRect(tx, 10, 1, 5);
      ctx.fillRect(tx, cssH - 15, 1, 5);
    }

    const scale = Math.min(cssW / LOGICAL_W, cssH / LOGICAL_H);
    const ox = (cssW - LOGICAL_W * scale) / 2;
    const oy = (cssH - LOGICAL_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    if (act === 0) renderAct0(ctx, t);
    else if (act === 1) renderAct1(ctx, t, chaosAge);
    else if (act === 2) renderAct2(ctx, t);
    else if (act === 3) renderAct3(ctx, t);
    else renderAct4(ctx, t);

    ctx.restore();
  };

  const animate = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;

    if (isPlaying) {
      timelineTime += dt;
      if (timelineTime >= TOTAL_DURATION) {
        timelineTime -= TOTAL_DURATION;
        chaosTriggeredAt = -10;
      }
    }

    const t = timelineTime;
    const act = actFromTime(t);
    if (act !== lastAct) {
      lastAct = act;
      callbacks.onActChange(act);
    }

    drawFrame(t, act);

    callbacks.onFrame({
      act,
      progress: t / TOTAL_DURATION,
      caption: captionForTime(t),
    });

    rafId = requestAnimationFrame(animate);
  };

  callbacks.onActChange(0);
  drawFrame(0, 0);
  rafId = requestAnimationFrame(animate);

  return {
    setAct(act: PanflowActIndex) {
      const clamped = Math.max(
        0,
        Math.min(ACT_START_TIMES.length - 1, Math.floor(act))
      ) as PanflowActIndex;
      timelineTime = ACT_START_TIMES[clamped] + 0.05;
      lastAct = clamped;
      chaosTriggeredAt = -10;
      drawFrame(timelineTime, clamped);
      callbacks.onActChange(clamped);
    },
    setPlaying(playing: boolean) {
      isPlaying = playing;
    },
    replay() {
      timelineTime = 0;
      isPlaying = true;
      lastAct = 0;
      chaosTriggeredAt = -10;
      drawFrame(0, 0);
      callbacks.onActChange(0);
    },
    triggerChaos() {
      timelineTime = 16.05;
      isPlaying = true;
      lastAct = 1;
      chaosTriggeredAt = timelineTime;
      drawFrame(timelineTime, 1);
      callbacks.onActChange(1);
    },
    dispose() {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    },
  };
}
