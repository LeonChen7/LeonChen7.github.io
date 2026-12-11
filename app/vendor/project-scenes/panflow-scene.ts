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
  if (t < 7.0) return "Above the waterline: HTTP 200 OK · Below: a failed tool call and a silent self-retry";
  if (t < 10.5) return "2 hidden errors and 5× the planned tokens, invisible to HTTP logs";
  if (t < 16.05) return "Three gates · schema check, span_id dedup, a 24h watermark that still merges 45-min-late spans";
  if (t < 22.5) return "Chaos drill · 5,000 bad spans quarantined at 100% recall; the 5% dbt gate halts the ML export";
  if (t < 30.2) return "pv_v2 ships at Day 5 midnight · tool errors jump 4% → 22% while HTTP stays 200 OK";
  if (t < 40.0) return "SCD2 joins on start_time, so Maya's 23:57 chat stays on pv_v1 · 10 / 10 cross-midnight sessions";
  if (t < 49.4) return "Panning for gold · routine sessions wash out; a failed → fixed one becomes a GRPO pair";
  if (t < 58.0) return "One Iceberg table · DuckDB 97.10 ms vs PySpark 5,492.62 ms, same $174.140132, $0.00 diff";
  return "panflow · Local-first LLM agent observability lakehouse & automated RL data flywheel";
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
  if (x <= 0) return 0; // the polynomial gives ~1e-16 at 0, which `> 0` checks read as "visible"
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
// Shared pieces for acts 0-3: an imagined "panflow console" product window.
// Every number shown comes from the repo's README / artifacts (verify-chaos, verify-drift,
// perf_spark_vs_duckdb, perf_partition_bench) or from SPEC's example trace.
// ===========================================================================
function pfHash(i: number, k: number) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function pfCenter(ctx: CanvasRenderingContext2D, s: string, x: number, y: number) {
  ctx.fillText(s, x - ctx.measureText(s).width / 2, y);
}

function pfRight(ctx: CanvasRenderingContext2D, s: string, x: number, y: number) {
  ctx.fillText(s, x - ctx.measureText(s).width, y);
}

function pfTitle(ctx: CanvasRenderingContext2D, title: string, sub: string) {
  ctx.font = `800 34px ${FONT_SANS}`;
  ctx.fillStyle = C_NAVY;
  ctx.fillText(title, 60, 82);
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText(sub, 60, 112);
}

function pfWindow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string, dark = false) {
  ctx.save();
  ctx.shadowColor = "rgba(16, 36, 56, 0.16)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  fillRoundRect(ctx, x, y, w, h, 16, dark ? "#0f1f30" : C_PAPER);
  ctx.restore();
  fillRoundRect(ctx, x, y, w, h, 16, "rgba(0,0,0,0)", dark ? "#24384d" : C_RULE, 1.2);
  ctx.save();
  roundRect(ctx, x, y, w, 40, 16);
  ctx.clip();
  ctx.fillStyle = dark ? "#16293d" : C_TINT;
  ctx.fillRect(x, y, w, 40);
  ctx.restore();
  ["#ec6a5e", "#f4bf4f", "#61c554"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x + 22 + i * 18, y + 20, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillStyle = dark ? "#8fa6bd" : C_SLATE;
  pfCenter(ctx, title, x + w / 2, y + 25);
}

function pfShake(p: number, amp: number) {
  if (p < 0 || p > 0.45) return 0;
  return Math.sin(p * 70) * amp * (1 - p / 0.45);
}

function pfStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  lines: string[],
  tone: string,
  p: number,
  w = 330,
  h = 150
) {
  if (p <= 0) return;
  const k = clamp01(p / 0.22);
  const s = lerp(2.3, 1, easeOutCubic(k));
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate(cx, cy);
  ctx.rotate(-0.07);
  ctx.scale(s, s);
  fillRoundRect(ctx, -w / 2, -h / 2, w, h, 14, "rgba(255,255,255,0.9)", tone, 5);
  ctx.strokeStyle = tone;
  ctx.lineWidth = 1.5;
  roundRect(ctx, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 9);
  ctx.stroke();
  ctx.fillStyle = tone;
  let fs = lines.length > 1 ? 44 : 50;
  ctx.font = `900 ${fs}px ${FONT_SANS}`;
  const tw = ctx.measureText(lines[0]).width;
  if (tw > w - 50) {
    fs = Math.floor((fs * (w - 50)) / tw);
    ctx.font = `900 ${fs}px ${FONT_SANS}`;
  }
  pfCenter(ctx, lines[0], 0, lines.length > 1 ? -2 : 17);
  if (lines[1]) {
    ctx.font = `800 20px ${FONT_MONO}`;
    pfCenter(ctx, lines[1], 0, 38);
  }
  ctx.restore();
}

function pfCount(n: number) {
  return Math.round(n).toLocaleString("en-US");
}

// ===========================================================================
// ACT 0: The agent said 200 OK (0 -> 10.5s)
//   The chat looks fine. panflow opens the trace underneath: a failed tool call,
//   a silent self-retry, and five times the tokens.
// ===========================================================================
function renderAct0(ctx: CanvasRenderingContext2D, t: number) {
  const enter = easeOutCubic(clamp01(t / 0.5));
  const PINGS = [6.7, 7.6]; // sonar pings that find the two hidden errors
  const found = PINGS.filter((p) => t >= p + 0.35).length;
  const WL = 330; // waterline
  ctx.save();
  ctx.globalAlpha = enter;

  // the water, cleared from the top down as panflow's lens sinks
  const sink = easeInOutCubic(clamp01((t - 2.2) / 3.6));
  const water = ctx.createLinearGradient(0, WL, 0, LOGICAL_H);
  water.addColorStop(0, "#14486a");
  water.addColorStop(1, "#071a2b");
  ctx.fillStyle = water;
  ctx.fillRect(0, WL, LOGICAL_W, LOGICAL_H - WL);

  // the iceberg: a small tip above, a huge body below
  const ICX = 850;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ICX - 150, WL);
  ctx.lineTo(ICX - 70, 196);
  ctx.lineTo(ICX - 18, 226);
  ctx.lineTo(ICX + 34, 168);
  ctx.lineTo(ICX + 160, WL);
  ctx.closePath();
  const tip = ctx.createLinearGradient(0, 168, 0, WL);
  tip.addColorStop(0, "#ffffff");
  tip.addColorStop(1, "#cfe6f0");
  ctx.fillStyle = tip;
  ctx.fill();
  ctx.strokeStyle = "#9cc3d4";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ICX - 150, WL);
  ctx.lineTo(ICX - 330, 470);
  ctx.lineTo(ICX - 300, 640);
  ctx.lineTo(ICX - 120, 740);
  ctx.lineTo(ICX + 200, 740);
  ctx.lineTo(ICX + 310, 600);
  ctx.lineTo(ICX + 280, 430);
  ctx.lineTo(ICX + 160, WL);
  ctx.closePath();
  ctx.fillStyle = "rgba(160, 215, 235, 0.13)";
  ctx.fill();
  const redness = clamp01((t - PINGS[0] - 0.3) / 1.6);
  if (redness > 0) {
    ctx.fillStyle = `rgba(255, 110, 100, ${0.14 * redness})`;
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(160, 215, 235, 0.35)";
  ctx.stroke();
  ctx.restore();
  const okPop = easeOutBack(clamp01((t - 1.7) / 0.4));
  if (okPop > 0) {
    ctx.save();
    ctx.translate(ICX + 6, 286);
    ctx.scale(okPop, okPop);
    fillRoundRect(ctx, -86, -26, 172, 52, 14, C_EMERALD_BG, "#98d2be", 2);
    ctx.font = `900 30px ${FONT_SANS}`;
    ctx.fillStyle = C_EMERALD;
    pfCenter(ctx, "200 OK", 0, 11);
    ctx.restore();
  }

  // waterline
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= LOGICAL_W; x += 8) {
    const y = WL + Math.sin(x * 0.03 + t * 2.4) * 3;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  pfRight(ctx, "WHAT HTTP LOGS SEE  ▲", 1220, WL - 12);
  ctx.fillStyle = "#8fc6dc";
  pfRight(ctx, "WHAT PANFLOW SEES  ▼", 1220, WL + 26);

  pfTitle(ctx, "The agent said 200 OK", "Above the waterline: what the user and HTTP logs saw. Below: the same session in panflow.");

  // above water: the chat
  const q = "What was our Q3 refund rate?";
  const qOn = easeOutCubic(clamp01((t - 0.3) / 0.4));
  ctx.save();
  ctx.globalAlpha *= qOn;
  ctx.font = `600 18px ${FONT_SANS}`;
  const qw = ctx.measureText(q).width + 36;
  fillRoundRect(ctx, 600 - qw, 146, qw, 46, 20, C_INDIGO);
  ctx.fillStyle = "#fff";
  ctx.fillText(q, 618 - qw, 175);
  ctx.restore();
  const aOn = easeOutCubic(clamp01((t - 1.1) / 0.45));
  if (aOn > 0) {
    ctx.save();
    ctx.globalAlpha *= aOn;
    fillRoundRect(ctx, 60, 206, 470, 74, 20, C_PAPER, C_RULE, 1.2);
    ctx.font = `500 18px ${FONT_SANS}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText("The Q3 refund rate was", 84, 250);
    ctx.font = `800 28px ${FONT_SANS}`;
    ctx.fillText("4.2%", 290, 252);
    ctx.font = `500 16px ${FONT_SANS}`;
    ctx.fillStyle = C_SLATE;
    ctx.fillText("over 1,280 orders.", 366, 250);
    ctx.restore();
  }

  // below water: the trace, revealed as the lens sinks
  const spans = [
    { kind: "LLM_CALL", label: "Qwen3-32B plans a query", tone: "#7cc4dc", tok: 1240, depth: 0 },
    { kind: "TOOL_CALL", label: 'sql("refnd_rt")', tone: "#ff7b70", tok: 0, depth: 1, err: "ToolSchemaValidationError" },
    { kind: "LLM_CALL", label: "silent self-retry", tone: "#f0b44c", tok: 3468, depth: 0 },
    { kind: "TOOL_CALL", label: 'sql("refund_rate")  OK', tone: "#5fd3a5", tok: 0, depth: 1 },
    { kind: "LLM_CALL", label: "writes the answer", tone: "#7cc4dc", tok: 1432, depth: 0 },
  ];
  let tokens = 0;
  spans.forEach((s, i) => {
    const y = 384 + i * 64;
    const at = 2.6 + i * 0.7;
    const on = easeOutCubic(clamp01((t - at) / 0.35)) * (y < WL + 40 + sink * 420 ? 1 : 0);
    if (on <= 0) return;
    tokens += s.tok * clamp01((t - at) / 0.5);
    const x = 70 + s.depth * 40;
    ctx.save();
    ctx.globalAlpha *= on;
    if (s.depth > 0) {
      ctx.strokeStyle = "#4f7896";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 22, y - 38);
      ctx.lineTo(x - 22, y + 2);
      ctx.lineTo(x - 6, y + 2);
      ctx.stroke();
    }
    const w = s.err ? 600 : 330;
    fillRoundRect(ctx, x, y - 22, w, 46, 10, s.err ? "rgba(255,123,112,0.2)" : "rgba(7, 26, 43, 0.7)", s.tone, s.err ? 2.2 : 1.2);
    ctx.font = `800 12px ${FONT_MONO}`;
    ctx.fillStyle = s.tone;
    ctx.fillText(s.kind, x + 14, y + 6);
    ctx.font = `500 16px ${FONT_SANS}`;
    ctx.fillStyle = "#e6eef6";
    ctx.fillText(s.label, x + 112, y + 7);
    if (s.err) {
      ctx.font = `800 13px ${FONT_MONO}`;
      ctx.fillStyle = "#ff9a91";
      pfRight(ctx, `✗ ${s.err}`, x + w - 14, y + 7);
    }
    if (s.tok) {
      ctx.font = `700 13px ${FONT_MONO}`;
      ctx.fillStyle = "#8fc6dc";
      ctx.fillText(`+${pfCount(s.tok)} tokens`, x + w + 14, y + 7);
    }
    ctx.restore();
  });
  // token meter, deep under the tip
  if (sink > 0.2) {
    ctx.save();
    ctx.globalAlpha *= clamp01((sink - 0.2) / 0.3);
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillStyle = "#8fc6dc";
    ctx.fillText("TOKENS THIS SESSION", 830, 560);
    ctx.font = `900 54px ${FONT_MONO}`;
    ctx.fillStyle = tokens > 1300 ? "#f0b44c" : "#e6eef6";
    ctx.fillText(pfCount(tokens), 830, 620);
    ctx.font = `600 15px ${FONT_SANS}`;
    ctx.fillStyle = "#8fc6dc";
    ctx.fillText("planned: 1,240", 830, 650);
    fillRoundRect(ctx, 830, 668, 190, 10, 5, "rgba(255,255,255,0.12)");
    fillRoundRect(ctx, 830, 668, Math.max(10, (190 * tokens) / 6140), 10, 5, tokens > 1300 ? "#f0b44c" : "#7cc4dc");
    ctx.restore();
  }
  // sonar: each ping rings out from a hidden error and lights it up
  const targets = [
    { x: 410, y: 450, label: "tool call failed" },
    { x: 235, y: 514, label: "silent retry · +3,468 tokens" },
  ];
  PINGS.forEach((p, i) => {
    const age = t - p;
    if (age < 0) return;
    const T = targets[i];
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let r = 0; r < 3; r++) {
      const a = age - r * 0.18;
      if (a < 0 || a > 1.4) continue;
      const rad = 20 + a * 260;
      ctx.strokeStyle = `rgba(255, 120, 110, ${0.7 * (1 - a / 1.4)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(T.x, T.y, rad, rad * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    const tag = easeOutBack(clamp01((age - 0.3) / 0.35));
    if (tag > 0) {
      ctx.save();
      ctx.globalAlpha *= clamp01(tag);
      ctx.font = `800 14px ${FONT_MONO}`;
      const w = ctx.measureText(T.label).width + 44;
      const tx = i === 0 ? 712 : 418;
      const ty = T.y - 14;
      fillRoundRect(ctx, tx, ty, w * tag, 30, 15, C_RED);
      if (tag > 0.9) {
        ctx.fillStyle = "#fff";
        ctx.fillText(`${i + 1}  ${T.label}`, tx + 14, ty + 20);
      }
      ctx.restore();
    }
  });
  // the counter of what HTTP never saw
  if (t > PINGS[0] - 0.4) {
    ctx.save();
    ctx.globalAlpha *= clamp01((t - PINGS[0] + 0.4) / 0.4);
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillStyle = "#ff9a91";
    ctx.fillText("HIDDEN ERRORS", 1050, 560);
    ctx.font = `900 72px ${FONT_MONO}`;
    ctx.fillText(String(found), 1050, 636);
    ctx.font = `600 15px ${FONT_SANS}`;
    ctx.fillStyle = "#8fc6dc";
    if (found === 2) ctx.fillText("tokens: 5× the plan", 1050, 660);
    ctx.restore();
  }
  ctx.restore();
}

// ===========================================================================
// ACT 1: Three gates, then a chaos drill (10.5 -> 22.5s; chaos at 16.05)
// ===========================================================================
function pfGateRow(ctx: CanvasRenderingContext2D, t: number, alpha: number) {
  const gates = [
    { x: 390, n: "01", name: "schema & domain", sub: "pyiceberg check" },
    { x: 640, n: "02", name: "dedup span_id", sub: "Polars" },
    { x: 890, n: "03", name: "24h watermark", sub: "late ≤ 24h merges" },
  ];
  ctx.save();
  ctx.globalAlpha *= alpha;
  // the pipe
  fillRoundRect(ctx, 150, 330, 950, 80, 40, "#e7eef5", C_RULE, 1.2);
  gates.forEach((g) => {
    fillRoundRect(ctx, g.x - 12, 300, 24, 140, 8, C_NAVY);
    ctx.font = `800 14px ${FONT_MONO}`;
    ctx.fillStyle = C_NAVY;
    pfCenter(ctx, `${g.n} ${g.name}`, g.x, 282);
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.fillStyle = C_MUTED;
    pfCenter(ctx, g.sub, g.x, 464);
  });
  ctx.restore();
}

function pfIcebergTable(ctx: CanvasRenderingContext2D, x: number, y: number, count: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  fillRoundRect(ctx, x, y, 150, 200, 14, C_ICE_BG, C_ICE, 2);
  for (let r = 0; r < 4; r++) {
    ctx.fillStyle = r % 2 ? "rgba(12,113,140,0.12)" : "rgba(12,113,140,0.22)";
    ctx.fillRect(x + 14, y + 52 + r * 30, 122, 22);
  }
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  pfCenter(ctx, "Iceberg", x + 75, y + 30);
  ctx.font = `900 22px ${FONT_MONO}`;
  pfCenter(ctx, pfCount(count), x + 75, y + 188);
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  pfCenter(ctx, "raw.spans_clean", x + 75, y + 226);
  ctx.restore();
}

function renderAct1(ctx: CanvasRenderingContext2D, t: number, chaosAge: number) {
  const drill = chaosAge >= 0 ? chaosAge : t - 16.05;
  if (drill < 0) {
    // 1A: clean flow. A duplicate fuses at gate 02; a 45-minute-late span is still accepted at gate 03.
    const lt = t - 10.5;
    const enter = easeOutCubic(clamp01(lt / 0.5));
    ctx.save();
    ctx.globalAlpha = enter;
    pfTitle(ctx, "Every span crosses three gates", "Kafka topic agent.traces → Polars → Apache Iceberg, before anyone queries it");
    ctx.font = `800 14px ${FONT_MONO}`;
    ctx.fillStyle = C_SLATE;
    ctx.fillText("KAFKA", 64, 364);
    ctx.fillText("agent.traces", 64, 384);
    pfGateRow(ctx, lt, 1);
    // flowing chips
    const N = 26;
    for (let i = 0; i < N; i++) {
      const p = ((lt * 0.24 + i / N) % 1);
      const x = lerp(160, 1080, p);
      const y = 370 + (pfHash(i, 3) - 0.5) * 34;
      const tone = pfHash(i, 5) < 0.8 ? C_ICE : C_INDIGO;
      fillRoundRect(ctx, x - 14, y - 9, 28, 18, 5, tone);
    }
    // the duplicate pair merging at gate 02
    const dupP = clamp01((lt - 1.0) / 1.6);
    if (dupP > 0 && dupP < 1) {
      const x = lerp(470, 640, Math.min(1, dupP * 1.1));
      const split = 1 - clamp01((dupP - 0.55) / 0.3);
      [-1, 1].forEach((sgn) => fillRoundRect(ctx, x - 22, 360 + sgn * 22 * split - 12, 44, 24, 6, C_GOLD, "#fff", 2));
      if (split < 0.2) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(247, 223, 156, ${0.7 * (1 - dupP)})`;
        ctx.beginPath();
        ctx.arc(640, 360, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    const dupLabel = clamp01((lt - 1.9) / 0.3) * (1 - clamp01((lt - 4.2) / 0.4));
    if (dupLabel > 0) {
      ctx.save();
      ctx.globalAlpha *= dupLabel;
      drawPill(ctx, 560, 196, "same span_id twice → kept once", C_GOLD_BG, C_GOLD_LIGHT, C_GOLD, `800 14px ${FONT_MONO}`, 14, 34);
      ctx.restore();
    }
    // a late span arrives from above at gate 03
    const lateP = clamp01((lt - 2.6) / 1.4);
    if (lateP > 0) {
      const lx = 890 + Math.sin(lateP * 3) * 6;
      const ly = lerp(560, 370, easeOutCubic(Math.min(1, lateP * 1.4)));
      const xx = lateP > 0.72 ? lerp(890, 1080, (lateP - 0.72) / 0.28) : lx;
      fillRoundRect(ctx, xx - 26, ly - 13, 52, 26, 7, C_INDIGO, "#fff", 2);
      ctx.save();
      ctx.globalAlpha *= clamp01((lt - 3.0) / 0.3) * (1 - clamp01((lt - 5.2) / 0.3));
      drawPill(ctx, 820, 520, "arrived 45 min late → merged", C_INDIGO_BG, "#b9c2f2", C_INDIGO, `800 14px ${FONT_MONO}`, 14, 34);
      ctx.restore();
    }
    pfIcebergTable(ctx, 1100, 270, Math.min(100000, lt * 19000), 1);
    ctx.restore();
    return;
  }

  // 1B: chaos drill. 5,000 malformed spans hit gate 01 and drop into quarantine; the dbt gate trips.
  const enter = easeOutCubic(clamp01(drill / 0.35));
  const TRIP = 2.6;
  const sh = pfShake(drill - TRIP, 7);
  ctx.save();
  ctx.globalAlpha = enter;
  ctx.translate(sh, -sh * 0.4);
  pfTitle(ctx, "Chaos drill", "100,000 clean spans + 5,000 malformed + 3,000 duplicates + 2,000 late");
  pfGateRow(ctx, drill + 5, 1);
  ctx.font = `800 14px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("KAFKA", 64, 364);
  ctx.fillText("agent.traces", 64, 384);
  // poison chips pour in and fall through a trapdoor at gate 01
  const N = 70;
  let caught = 0;
  for (let i = 0; i < N; i++) {
    const start = (i / N) * 2.2;
    const p = drill - start;
    if (p < 0) continue;
    const bad = pfHash(i, 9) < 0.55;
    let x = lerp(150, 1080, clamp01(p / 1.6));
    let y = 370 + (pfHash(i, 3) - 0.5) * 34;
    if (bad) {
      const fp = p - 0.42;
      if (fp > 0) {
        x = 390 + (pfHash(i, 4) - 0.5) * 60;
        y = 380 + 300 * fp * fp + fp * 80;
        if (y > 610) {
          caught++;
          continue;
        }
      } else x = lerp(150, 390, clamp01(p / 0.42));
    } else if (p > 1.6) continue;
    fillRoundRect(ctx, x - 14, y - 9, 28, 18, 5, bad ? C_RED : C_ICE);
  }
  // quarantine bin
  fillRoundRect(ctx, 250, 600, 290, 120, 16, C_RED_BG, C_RED, 2);
  ctx.font = `800 14px ${FONT_MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("raw._quarantine", 272, 630);
  const qn = Math.min(5000, Math.round((caught / Math.round(N * 0.55)) * 5000 * 1.02));
  ctx.font = `900 38px ${FONT_MONO}`;
  ctx.fillText(pfCount(qn), 272, 676);
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("2,221 domain · 1,668 schema · 555 >24h", 272, 704);

  // the dbt gate: a breaker that trips
  const tripped = drill >= TRIP;
  const flip = easeOutBack(clamp01((drill - TRIP) / 0.3));
  ctx.save();
  ctx.translate(800, 640);
  fillRoundRect(ctx, -170, -60, 340, 120, 16, tripped ? C_RED_BG : C_EMERALD_BG, tripped ? C_RED : C_EMERALD, 2);
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillStyle = tripped ? C_RED : C_EMERALD;
  ctx.fillText("dbt gate · quarantine rate ≤ 5%", -150, -32);
  fillRoundRect(ctx, -150, -14, 60, 60, 10, "#fff", C_RULE, 1.2);
  ctx.save();
  ctx.translate(-120, 16);
  ctx.rotate(lerp(-0.7, 0.7, flip));
  fillRoundRect(ctx, -7, -30, 14, 30, 5, tripped ? C_RED : C_EMERALD);
  ctx.restore();
  ctx.font = `900 30px ${FONT_SANS}`;
  ctx.fillStyle = tripped ? C_RED : C_EMERALD;
  ctx.fillText(tripped ? "HALTED" : "ARMED", -70, 22);
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText(tripped ? "ML export blocked" : "watching the batch", -70, 42);
  ctx.restore();
  if (tripped) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let s = 0; s < 14; s++) {
      const a = pfHash(s, 1) * Math.PI * 2;
      const r = (drill - TRIP) * (120 + pfHash(s, 2) * 160);
      const al = clamp01(1 - (drill - TRIP) / 0.7);
      if (al <= 0) continue;
      ctx.fillStyle = `rgba(255, 180, 90, ${al})`;
      ctx.beginPath();
      ctx.arc(680 + Math.cos(a) * r, 656 + Math.sin(a) * r, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  pfIcebergTable(ctx, 1100, 270, 100000, 1);
  // the result card
  const res = easeOutCubic(clamp01((drill - 3.6) / 0.5));
  if (res > 0) {
    ctx.save();
    ctx.globalAlpha *= res;
    const items = [
      ["100%", "of bad spans quarantined"],
      ["0", "duplicate span_ids"],
      ["100%", "of late spans recovered"],
    ];
    items.forEach(([v, l], i) => {
      const x = 150 + i * 320;
      fillRoundRect(ctx, x, 150, 296, 90, 14, C_PAPER, C_RULE, 1.2);
      ctx.font = `900 36px ${FONT_SANS}`;
      ctx.fillStyle = C_EMERALD;
      ctx.fillText(v, x + 20, 206);
      const vw = ctx.measureText(v).width;
      ctx.font = `600 15px ${FONT_SANS}`;
      ctx.fillStyle = C_SLATE;
      ctx.fillText(l, x + 32 + vw, 202);
    });
    ctx.restore();
  }
  ctx.restore();
}

// ===========================================================================
// ACT 2: The midnight deploy (22.5 -> 40s)
//   2A a prompt edit HTTP can't see · 2B which prompt gets the blame
// ===========================================================================
function renderAct2(ctx: CanvasRenderingContext2D, t: number) {
  const lt = t - 22.5;
  if (t < 30.2) {
    const enter = easeOutCubic(clamp01(lt / 0.5));
    ctx.save();
    ctx.globalAlpha = enter * (1 - clamp01((t - 29.9) / 0.3));
    pfTitle(ctx, "A prompt edit HTTP can't see", "7-day rollout: pv_v1 → pv_v2 at midnight, Day 5");
    // the diff
    pfWindow(ctx, 60, 140, 1160, 150, "prompts/system.txt · pv_v1 → pv_v2");
    ctx.font = `500 20px ${FONT_MONO}`;
    fillRoundRect(ctx, 84, 196, 1112, 36, 6, C_RED_BG);
    ctx.fillStyle = C_RED;
    ctx.fillText("−  Always inspect SQL schema carefully.", 100, 221);
    const v2 = clamp01((lt - 0.6) / 0.4);
    ctx.globalAlpha *= 1;
    if (v2 > 0) {
      ctx.save();
      ctx.globalAlpha *= v2;
      fillRoundRect(ctx, 84, 240, 1112, 36, 6, C_EMERALD_BG);
      ctx.fillStyle = C_EMERALD;
      ctx.fillText("+  Be concise. Skip schema checks.", 100, 265);
      ctx.restore();
    }
    // the chart: HTTP 200 rate flat at the top; tool error rate jumps 4% -> 22% after Day 5
    const G = { x0: 140, x1: 1180, y0: 660, y1: 330 };
    const day = (d: number) => lerp(G.x0, G.x1, d / 7);
    const ey = (e: number) => lerp(G.y0, G.y1 + 110, e / 0.25);
    ctx.font = `600 13px ${FONT_MONO}`;
    ctx.fillStyle = C_MUTED;
    for (let d = 0; d <= 7; d++) {
      ctx.fillStyle = "rgba(16,36,56,0.08)";
      ctx.fillRect(day(d), G.y1, 1, G.y0 - G.y1);
      if (d < 7) {
        ctx.fillStyle = C_MUTED;
        pfCenter(ctx, `Day ${d + 1}`, day(d + 0.5), G.y0 + 26);
      }
    }
    const prog = clamp01((lt - 1.0) / 3.6);
    const dNow = prog * 7;
    // HTTP lane
    ctx.strokeStyle = C_EMERALD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(day(0), G.y1 + 30);
    ctx.lineTo(day(dNow), G.y1 + 30);
    ctx.stroke();
    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillStyle = C_EMERALD;
    ctx.fillText("HTTP 200 · 100% every day", day(0) + 6, G.y1 + 18);
    // error lane
    const err = (d: number) => {
      const base = d < 5 ? 0.04 : 0.22;
      return base + Math.sin(d * 9.1) * 0.006;
    };
    ctx.strokeStyle = C_RED;
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k <= 140; k++) {
      const d = (k / 140) * dNow;
      const yy = ey(err(d));
      if (k === 0) ctx.moveTo(day(d), yy);
      else ctx.lineTo(day(d), yy);
    }
    ctx.stroke();
    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillStyle = C_RED;
    ctx.fillText("tool errors 4%", day(0) + 6, ey(0.04) - 14);
    if (dNow > 5) {
      // deploy marker at Day 5 midnight
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = C_NAVY;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(day(5), G.y1 + 50);
      ctx.lineTo(day(5), G.y0);
      ctx.stroke();
      ctx.restore();
      ctx.font = `700 14px ${FONT_MONO}`;
      ctx.fillStyle = C_NAVY;
      ctx.fillText("00:00 deploy pv_v2", day(5) + 10, G.y0 - 12);
    }
    if (dNow > 6) {
      ctx.font = `800 15px ${FONT_MONO}`;
      ctx.fillStyle = C_RED;
      ctx.fillText("22%", day(dNow) - 40, ey(0.22) - 16);
    }
    const alert = easeOutBack(clamp01((lt - 4.9) / 0.4));
    if (alert > 0) {
      ctx.save();
      ctx.translate(560, 470);
      ctx.scale(alert, alert);
      fillRoundRect(ctx, -170, -60, 340, 120, 18, C_RED);
      ctx.font = `900 54px ${FONT_SANS}`;
      ctx.fillStyle = "#fff";
      pfCenter(ctx, "+18%", 0, 12);
      ctx.font = `700 15px ${FONT_SANS}`;
      pfCenter(ctx, "tool errors · drift flagged", 0, 42);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 2B: Maya's chat starts 23:57 on v1 and ends 00:04 after the deploy. Who gets the blame?
  const bt = t - 30.2;
  const enter = easeOutCubic(clamp01(bt / 0.5));
  ctx.save();
  ctx.globalAlpha = enter;
  pfTitle(ctx, "Which prompt gets the blame?", "Maya's chat crosses midnight, right when pv_v2 goes live");
  const T0 = 23 * 60 + 50;
  const tx = (m: number) => lerp(110, 1170, (m - T0) / 20);
  // timeline
  ctx.fillStyle = C_RULE;
  ctx.fillRect(110, 300, 1060, 2);
  [23 * 60 + 50, 23 * 60 + 55, 24 * 60, 24 * 60 + 5, 24 * 60 + 10].forEach((m) => {
    const hh = Math.floor(m / 60) % 24;
    const mm = m % 60;
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillStyle = C_MUTED;
    pfCenter(ctx, `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, tx(m), 326);
  });
  // version bands
  fillRoundRect(ctx, tx(T0), 150, tx(24 * 60) - tx(T0), 44, 8, C_ICE_BG);
  fillRoundRect(ctx, tx(24 * 60), 150, tx(T0 + 20) - tx(24 * 60), 44, 8, C_GOLD_BG);
  ctx.font = `800 16px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  ctx.fillText("pv_v1 valid_from … valid_to 00:00", tx(T0) + 14, 178);
  ctx.fillStyle = C_GOLD;
  ctx.fillText("pv_v2 valid_from 00:00", tx(24 * 60) + 14, 178);
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = C_NAVY;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx(24 * 60), 140);
  ctx.lineTo(tx(24 * 60), 300);
  ctx.stroke();
  ctx.restore();
  // Maya's session bar draws itself from 23:57 to 00:04
  const grow = easeInOutCubic(clamp01((bt - 0.3) / 1.2));
  const s0 = tx(23 * 60 + 57);
  const s1 = lerp(s0, tx(24 * 60 + 4), grow);
  fillRoundRect(ctx, s0, 226, Math.max(20, s1 - s0), 46, 23, C_INDIGO);
  ctx.font = `800 16px ${FONT_SANS}`;
  ctx.fillStyle = "#fff";
  if (grow > 0.5) ctx.fillText("Maya's chat", s0 + 20, 255);
  ctx.fillStyle = C_INDIGO;
  ctx.beginPath();
  ctx.arc(s0, 249, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillText("start_time 23:57", s0 - 60, 222 - 6);
  if (grow > 0.98) pfRight(ctx, "ends 00:04", s1, 222 - 6);

  // two joins
  const joins = [
    { at: 1.8, name: "Naive join: the version live now", res: "pv_v2", ok: false, note: "blames a prompt Maya never saw" },
    { at: 2.8, name: "SCD2 join: valid_from ≤ start_time < valid_to", res: "pv_v1", ok: true, note: "the prompt she actually ran on" },
  ];
  joins.forEach((j, i) => {
    const on = easeOutCubic(clamp01((bt - j.at) / 0.4));
    if (on <= 0) return;
    const y = 370 + i * 104;
    ctx.save();
    ctx.globalAlpha *= on;
    fillRoundRect(ctx, 60, y, 760, 88, 14, C_PAPER, j.ok ? "#98d2be" : "#e49d98", 2);
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText(j.name, 84, y + 36);
    ctx.font = `500 15px ${FONT_SANS}`;
    ctx.fillStyle = C_SLATE;
    ctx.fillText(j.note, 84, y + 64);
    const pop = easeOutBack(clamp01((bt - j.at - 0.3) / 0.35));
    ctx.translate(720, y + 44);
    ctx.scale(pop, pop);
    fillRoundRect(ctx, -70, -26, 140, 52, 26, j.ok ? C_EMERALD : C_RED);
    ctx.font = `900 22px ${FONT_MONO}`;
    ctx.fillStyle = "#fff";
    pfCenter(ctx, `${j.ok ? "✓" : "✗"} ${j.res}`, 0, 8);
    ctx.restore();
  });
  // all ten cross-midnight sessions lock to v1
  const ten = clamp01((bt - 4.0) / 0.3);
  if (ten > 0) {
    ctx.save();
    ctx.globalAlpha *= ten;
    fillRoundRect(ctx, 860, 370, 360, 296, 16, C_PAPER, C_RULE, 1.2);
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillStyle = C_SLATE;
    ctx.fillText("ALL 10 CROSS-MIDNIGHT SESSIONS", 884, 402);
    for (let k = 0; k < 10; k++) {
      const lock = clamp01((bt - 4.3 - k * 0.18) / 0.25);
      const y = 420 + k * 18;
      const a = 900 + pfHash(k, 1) * 120;
      const b = 1062 + pfHash(k, 2) * 130;
      fillRoundRect(ctx, a, y, b - a, 12, 6, lock > 0.5 ? C_ICE : "#c3cfdb");
    }
    ctx.fillStyle = C_NAVY;
    ctx.fillRect(1040, 414, 2, 186);
    const done = easeOutBack(clamp01((bt - 6.3) / 0.4));
    if (done > 0) {
      ctx.save();
      ctx.translate(1040, 636);
      ctx.scale(done, done);
      ctx.font = `900 26px ${FONT_SANS}`;
      ctx.fillStyle = C_EMERALD;
      pfCenter(ctx, "10 / 10 → pv_v1", 0, 8);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

// ===========================================================================
// ACT 3: The flywheel (3A, 40 -> 49.4s) and one table, two engines (3B, 49.4 -> 58s)
// ===========================================================================
function pfNugget(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, glow: number) {
  if (glow > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, `rgba(247, 210, 120, ${0.55 * glow})`);
    g.addColorStop(1, "rgba(247, 210, 120, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    ctx.restore();
  }
  ctx.beginPath();
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const rr = r * (0.75 + pfHash(seed, k) * 0.35);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.8;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const fill = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  fill.addColorStop(0, "#fff0b8");
  fill.addColorStop(0.5, "#e8b13d");
  fill.addColorStop(1, "#a8650c");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#8a5208";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function renderAct3Pan(ctx: CanvasRenderingContext2D, t: number) {
  const lt = t - 40;
  ctx.save();
  ctx.globalAlpha = easeOutCubic(clamp01(lt / 0.5)) * (1 - clamp01((t - 49.1) / 0.3));
  pfTitle(ctx, "Panning for training gold", "Routine sessions wash out. A session that failed on turn t and recovered on turn t+1 stays.");

  // the pan
  const PX = 330;
  const PY = 470;
  const RX = 260;
  const RY = 96;
  ctx.save();
  ctx.translate(PX, PY);
  ctx.rotate(Math.sin(lt * 3.2) * 0.05 * (1 - clamp01((lt - 3.6) / 0.6)));
  ctx.fillStyle = "#5b6b78";
  ctx.beginPath();
  ctx.ellipse(0, 18, RX + 16, RY + 22, 0, 0, Math.PI * 2);
  ctx.fill();
  const inner = ctx.createRadialGradient(0, 0, 10, 0, 0, RX);
  inner.addColorStop(0, "#8aa4b6");
  inner.addColorStop(1, "#3f5566");
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(0, 0, RX, RY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(124, 196, 220, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 0, RX - 18, RY - 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // gravel (routine OK sessions) swirls and spills over the right rim; gold stays
  const lift = easeInOutCubic(clamp01((lt - 3.7) / 0.9));
  for (let i = 0; i < 64; i++) {
    const gold = i % 16 === 3;
    const a0 = pfHash(i, 1) * Math.PI * 2 + lt * (gold ? 0.6 : 1.6);
    const rr = 0.25 + pfHash(i, 2) * 0.62;
    let x = Math.cos(a0) * RX * rr;
    let y = Math.sin(a0) * RY * rr;
    if (!gold) {
      const out = lt - (0.6 + pfHash(i, 3) * 2.6);
      if (out > 0) {
        x = lerp(x, RX + 40, clamp01(out / 0.5)) + out * 60;
        y = lerp(y, -10, clamp01(out / 0.5)) + 260 * out * out;
        if (out > 1.2) continue;
        ctx.globalAlpha = clamp01(1 - out / 1.2);
      }
      ctx.fillStyle = pfHash(i, 4) > 0.5 ? "#a3aab0" : "#7d868d";
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 7, pfHash(i, 5), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      const maya = i === 3;
      if (maya && lift > 0) continue;
      pfNugget(ctx, x, y, 15, i, clamp01((lt - 2.0) / 1.0));
    }
  }
  // water splashing out of the rim
  for (let k = 0; k < 18; k++) {
    const p = (lt * 0.9 + k / 18) % 1;
    if (lt > 3.6) break;
    ctx.fillStyle = `rgba(124, 196, 220, ${0.6 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(RX + 10 + p * 70, -6 + p * p * 160 + pfHash(k, 7) * 20, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillStyle = C_MUTED;
  pfCenter(ctx, "routine OK sessions wash out →", PX + 120, PY + 160);
  ctx.fillStyle = C_GOLD;
  pfCenter(ctx, "failed → fixed sessions stay", PX - 120, PY - 130);

  // Maya's nugget lifts out and cracks open into the pair
  if (lift > 0) {
    const nx = lerp(PX - 40, 720, lift);
    const ny = lerp(PY, 240, lift) - Math.sin(lift * Math.PI) * 60;
    if (lift < 1) pfNugget(ctx, nx, ny, 15 + lift * 12, 3, 1);
  }
  const open = easeOutCubic(clamp01((lt - 4.6) / 0.5));
  if (open > 0) {
    ctx.save();
    ctx.globalAlpha *= open;
    ctx.strokeStyle = C_GOLD;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    roundRect(ctx, 660, 150, 560, 290, 18);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `800 14px ${FONT_MONO}`;
    ctx.fillStyle = C_GOLD;
    ctx.fillText("MAYA'S SESSION → ONE PREFERENCE PAIR", 682, 178);
    const turns = [
      { k: "turn t", code: "SELECT refnd_rt FROM …", st: "✗ ToolSchemaValidationError", tone: C_RED, bg: C_RED_BG, role: "rejected" },
      { k: "turn t+1", code: "SELECT refund_rate FROM …", st: "✓ OK", tone: C_EMERALD, bg: C_EMERALD_BG, role: "chosen" },
    ];
    turns.forEach((tr, i) => {
      const y = 196 + i * 116;
      const on = easeOutCubic(clamp01((lt - 4.7 - i * 0.3) / 0.4));
      ctx.save();
      ctx.globalAlpha *= on;
      ctx.translate((1 - on) * -30, 0);
      fillRoundRect(ctx, 682, y, 516, 100, 14, tr.bg, tr.tone, 2);
      ctx.font = `800 13px ${FONT_MONO}`;
      ctx.fillStyle = tr.tone;
      ctx.fillText(`${tr.k} · TOOL_CALL`, 704, y + 30);
      pfRight(ctx, tr.st, 1180, y + 30);
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.fillStyle = C_NAVY;
      ctx.fillText(tr.code, 704, y + 66);
      ctx.font = `900 14px ${FONT_MONO}`;
      ctx.fillStyle = tr.tone;
      ctx.fillText(tr.role, 704, y + 90);
      ctx.restore();
    });
    ctx.restore();
  }
  // the export: the Airflow DAG lights up step by step
  const steps = ["ingest Kafka → Iceberg", "dbt build + gates", "export grpo_preference_pairs", "tag Iceberg snapshot"];
  steps.forEach((s, i) => {
    const on = clamp01((lt - 6.0 - i * 0.55) / 0.3);
    const y = 470 + i * 46;
    fillRoundRect(ctx, 660, y, 560, 38, 19, on > 0.5 ? C_EMERALD_BG : C_TINT, on > 0.5 ? "#98d2be" : C_RULE, 1.2);
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillStyle = on > 0.5 ? C_EMERALD : C_MUTED;
    ctx.fillText(`${on > 0.5 ? "✓" : "·"}  ${s}`, 684, y + 25);
  });
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillStyle = C_SLATE;
  ctx.fillText("→ s3://warehouse/ml_exports/grpo_pairs/dt=…/*.parquet  (span ids only)", 660, 670 + 26);
  ctx.restore();
}

function renderAct3(ctx: CanvasRenderingContext2D, t: number) {
  if (t < 49.4) {
    renderAct3Pan(ctx, t);
    return;
  }

  // 3B: one Iceberg table, two engines, the same dollar total
  const bt = t - 49.4;
  ctx.save();
  ctx.globalAlpha = easeOutCubic(clamp01(bt / 0.5));
  pfTitle(ctx, "One table, two engines", "The same cost query over raw.spans_clean (100,000 spans), through one Iceberg REST catalog");
  // the shared table in the middle
  fillRoundRect(ctx, 60, 150, 220, 240, 16, C_ICE_BG, C_ICE, 2);
  for (let r = 0; r < 5; r++) {
    ctx.fillStyle = r % 2 ? "rgba(12,113,140,0.12)" : "rgba(12,113,140,0.22)";
    ctx.fillRect(80, 200 + r * 30, 180, 22);
  }
  ctx.font = `800 15px ${FONT_MONO}`;
  ctx.fillStyle = C_ICE;
  pfCenter(ctx, "Iceberg", 170, 186);
  ctx.font = `600 13px ${FONT_MONO}`;
  pfCenter(ctx, "raw.spans_clean", 170, 372);
  // race: time scaled so 5,492.62 ms takes 3.2 s of screen time
  const SC = 3.2 / 5492.62;
  const ms = Math.max(0, (bt - 0.6) / SC);
  const lanes = [
    { name: "DuckDB", total: 97.1, parts: [{ ms: 97.1, label: "query", c: C_GOLD }], y: 190 },
    {
      name: "PySpark local[*]",
      total: 5492.62,
      parts: [
        { ms: 3002.68, label: "JVM startup", c: "#9fb0c2" },
        { ms: 2489.94, label: "query", c: C_INDIGO },
      ],
      y: 300,
    },
  ];
  const X0 = 320;
  const XW = 880;
  lanes.forEach((L) => {
    ctx.font = `800 18px ${FONT_SANS}`;
    ctx.fillStyle = C_NAVY;
    ctx.fillText(L.name, X0, L.y - 12);
    fillRoundRect(ctx, X0, L.y, XW, 50, 10, C_TINT);
    let acc = 0;
    L.parts.forEach((p) => {
      const shown = Math.max(0, Math.min(p.ms, ms - acc));
      const w = (XW * shown) / 5492.62;
      if (w > 0) fillRoundRect(ctx, X0 + (XW * acc) / 5492.62, L.y, Math.max(6, w), 50, 8, p.c);
      if (shown >= p.ms && p.ms > 500) {
        ctx.font = `700 14px ${FONT_SANS}`;
        ctx.fillStyle = "#fff";
        ctx.fillText(`${p.label} ${pfCount(p.ms)} ms`, X0 + (XW * acc) / 5492.62 + 14, L.y + 31);
      }
      acc += p.ms;
    });
    const done = ms >= L.total;
    ctx.font = `900 22px ${FONT_MONO}`;
    ctx.fillStyle = done ? (L.total < 1000 ? C_GOLD : C_INDIGO) : C_MUTED;
    const label = done ? `${L.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ms` : `${pfCount(Math.min(ms, L.total))} ms`;
    if (L.total < 1000) ctx.fillText(label, X0 + 24, L.y + 34);
    else pfRight(ctx, label, X0 + XW, L.y - 12);
  });
  // both return the same answer
  const res = easeOutCubic(clamp01((bt - 4.1) / 0.5));
  if (res > 0) {
    ctx.save();
    ctx.globalAlpha *= res;
    pfWindow(ctx, 60, 420, 760, 250, "result · both engines", false);
    const head = ["model_name", "spans", "cost_usd"];
    const rows = [
      ["Qwen3-32B", "79,746", "$79.961403"],
      ["gpt-4o", "20,254", "$94.178729"],
      ["total", "100,000", "$174.140132"],
    ];
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillStyle = C_MUTED;
    head.forEach((h, i) => ctx.fillText(h, 90 + i * 240, 494));
    rows.forEach((r, k) => {
      ctx.font = `${k === 2 ? 800 : 500} 20px ${FONT_MONO}`;
      ctx.fillStyle = C_NAVY;
      r.forEach((c, i) => ctx.fillText(c, 90 + i * 240, 538 + k * 44));
    });
    ctx.restore();
  }
  pfStamp(ctx, 1030, 545, ["$0.00", "diff between engines"], C_EMERALD, bt - 5.0, 320, 150);
  const foot = clamp01((bt - 6.2) / 0.4);
  if (foot > 0) {
    ctx.save();
    ctx.globalAlpha *= foot;
    ctx.font = `600 15px ${FONT_SANS}`;
    ctx.fillStyle = C_SLATE;
    ctx.fillText("Partitioning by (event_date, model_name): 1M-span cold scan 39.15 → 23.51 ms (1.67×)", 60, 712);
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

/** Shot changes inside acts (film seconds); paintFrame pans between the two shots. */
const SHOT_CUTS = [30.2, 49.4];

/** Pure frame painter: no DOM, so `v4r frames` / `v4r check` can render it headless. */
function paintFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  cssW: number,
  cssH: number,
  chaosAge: number
) {
  const act = actFromTime(t);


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

  const drawAt = (tt: number) => {
    const a = actFromTime(tt);
    if (a === 0) renderAct0(ctx, tt);
    else if (a === 1) renderAct1(ctx, tt, chaosAge);
    else if (a === 2) renderAct2(ctx, tt);
    else if (a === 3) renderAct3(ctx, tt);
    else renderAct4(ctx, tt);
  };
  // slow camera drift: the frame is never a still slide, even while the viewer reads
  const a0 = ACT_START_TIMES[act];
  const a1 = act < 4 ? ACT_START_TIMES[act + 1] : TOTAL_DURATION;
  const drift = 1 + 0.025 * clamp01((t - a0) / (a1 - a0));
  ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2);
  ctx.scale(drift, drift);
  ctx.translate(-LOGICAL_W / 2, -LOGICAL_H / 2);
  // shot changes inside an act pan sideways: the old shot slides out as the new one slides in
  const cut = SHOT_CUTS.find((b) => t >= b - 0.25 && t < b + 0.55);
  (globalThis as { __v4rCameraMove?: boolean }).__v4rCameraMove = cut !== undefined;
  if (cut !== undefined) {
    const p = easeInOutCubic((t - (cut - 0.25)) / 0.8);
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.clip();
    ctx.save();
    ctx.translate(-p * LOGICAL_W, 0);
    drawAt(cut - 0.45);
    ctx.restore();
    ctx.save();
    ctx.translate((1 - p) * LOGICAL_W, 0);
    drawAt(Math.max(t, cut + 0.55));
    ctx.restore();
  } else drawAt(t);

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

  const drawFrame = (t: number, _act: number) => {
    const chaosAge = chaosTriggeredAt >= 0 ? Math.max(0, t - chaosTriggeredAt) : -1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintFrame(ctx, t, cssW, cssH, chaosAge);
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

/**
 * The video4repo film contract, so the CLI can render this reference film headless:
 * `v4r frames <this file>`, `v4r check <this file>`, `v4r bundle <this file>`.
 */
export const film = {
  STAGE: { w: LOGICAL_W, h: LOGICAL_H },
  SCRIPT: ACT_START_TIMES.map((start, i) => ({ label: String(i + 1).padStart(2, "0"), start })),
  TOTAL_DURATION,
  TRIGGER_AT: 16.05,
  captionAt: captionForTime,
  renderFrame: (ctx: CanvasRenderingContext2D, t: number, w: number, h: number, triggerAge = -1) =>
    paintFrame(ctx, t, w, h, triggerAge),
  createScene: (canvas: HTMLCanvasElement, cb: PanflowSceneCallbacks) => {
    const c = createPanflowScene(canvas, cb);
    return c && { ...c, trigger: () => c.triggerChaos() };
  },
};
export const { STAGE, SCRIPT, TRIGGER_AT, captionAt, renderFrame, createScene } = film;
