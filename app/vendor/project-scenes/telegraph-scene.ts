export type TelegraphActIndex = 0 | 1 | 2 | 3 | 4;

export interface TelegraphFrameState {
  act: TelegraphActIndex;
  progress: number;
  caption: string;
}

export interface TelegraphSceneCallbacks {
  onActChange: (act: TelegraphActIndex) => void;
  onFrame: (frame: TelegraphFrameState) => void;
}

export interface TelegraphSceneController {
  setAct: (act: TelegraphActIndex) => void;
  setPlaying: (playing: boolean) => void;
  replay: () => void;
  triggerGlueGuard: () => void;
  dispose: () => void;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 760;
const ACT_START_TIMES: [number, number, number, number, number] = [0, 9.6, 20.8, 35.4, 45.6];
const TOTAL_DURATION = 51.0;

// Sunlit vintage telegraph & letterpress palette
const C_INK = "#1e1914";
const C_SEPIA = "#625341";
const C_RULE = "#cbbda4";
const C_CREAM = "#fbf6ea";
const C_SHEET = "#fcf8ef";
const C_TAPE = "#f6e7c1";
const C_KRAFT = "#dfc9a2";
const C_RED = "#b83726";
const C_GREEN = "#1b6b58";
const C_BRASS = "#a9721b";
const C_COBALT = "#26538d";

function actFromTime(t: number): TelegraphActIndex {
  if (t < ACT_START_TIMES[1]) return 0;
  if (t < ACT_START_TIMES[2]) return 1;
  if (t < ACT_START_TIMES[3]) return 2;
  if (t < ACT_START_TIMES[4]) return 3;
  return 4;
}

function captionForTime(t: number): string {
  if (t < 4.5) return "The game · A 0.6B clerk writes ≤ N words; a frozen 1.7B reader answers from them alone";
  if (t < 9.6) return "Hard gate · SFT wrote 15 words for a 12-word budget: paid 0, though its answers were worth 0.40";
  if (t < 15.2) return "The reader is the judge · GRPO's 10 words get one answer right; four fail for three reasons";
  if (t < 20.8) return "Walking the edge · SFT and PPO fall off half the time; GRPO stands 4 words back, DPO 12";
  if (t < 26.0) return "GRPO lurches to 62% of the budget by step 20, then settles near 76%";
  if (t < 31.0) return "The worse telegram gets paid · 23 words worth 0.56 earn 0; 13 words worth 0.47 earn 0.47";
  if (t < 35.4) return "DPO learns 'shorter' from its pairs; PPO's critic never learns, so the policy barely moves";
  if (t < 40.6) return "Scoreboard · GRPO beats truncation at every budget: +70% at 12 words, +36% on average";
  if (t < 45.6) return "Where it still fails · relations dropped, a word over, and silence filled by the reader's prior";
  return "telegraph-rl · Qwen3, LoRA, SFT, GRPO, DPO & PPO from scratch in PyTorch (HF parity 1e-4)";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function hash01(i: number, k: number) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  if (x <= 0) return 0; // the polynomial gives ~1e-16 at 0, which `> 0` checks read as "visible"
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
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
  lineWidth = 1.5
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

function drawPaperCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  border: string,
  radius = 6
) {
  ctx.save();
  ctx.shadowColor = "rgba(58, 44, 24, 0.12)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  fillRoundRect(ctx, x, y, w, h, radius, fill, border, 1.5);
  ctx.restore();
}

// ===========================================================================
// Shared pieces for the redesigned acts: one imagined app window ("telegraph"),
// big stamps, word slots. Each beat has one large thing moving at a time.
// ===========================================================================
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, sans-serif";
const MONO = "ui-monospace, Menlo, 'Courier New', monospace";

function tgCenter(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number) {
  ctx.fillText(text, cx - ctx.measureText(text).width / 2, y);
}

function tgRight(ctx: CanvasRenderingContext2D, text: string, rx: number, y: number) {
  ctx.fillText(text, rx - ctx.measureText(text).width, y);
}

function tgTitle(ctx: CanvasRenderingContext2D, title: string, sub: string) {
  ctx.font = `700 34px ${SERIF}`;
  ctx.fillStyle = C_INK;
  ctx.fillText(title, 60, 76);
  ctx.font = `400 17px ${SANS}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText(sub, 60, 106);
}

/** The imagined product: a light app window with a title bar. */
function tgWindow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  ctx.save();
  ctx.shadowColor = "rgba(58, 44, 24, 0.16)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  fillRoundRect(ctx, x, y, w, h, 16, "#fffdf8", "#d8cbb2", 1.2);
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, 38, 16);
  ctx.clip();
  ctx.fillStyle = "#f4ecdb";
  ctx.fillRect(x, y, w, 38);
  ctx.restore();
  ctx.strokeStyle = "#e2d6bf";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 38);
  ctx.lineTo(x + w, y + 38);
  ctx.stroke();
  ["#e0a59a", "#e7cf8f", "#a9cfa0"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x + 22 + i * 20, y + 19, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = `600 13px ${MONO}`;
  ctx.fillStyle = C_SEPIA;
  tgCenter(ctx, title, x + w / 2, y + 24);
}

/** A rubber stamp that slams down: p is seconds since it landed. */
function tgStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  lines: string[],
  tone: string,
  p: number,
  w = 340,
  h = 170
) {
  if (p < 0) return;
  const land = clamp01(p / 0.16);
  const scale = lerp(2.3, 1, easeOutExpo(land));
  ctx.save();
  ctx.globalAlpha *= clamp01(p / 0.08) * 0.92;
  ctx.translate(cx, cy);
  ctx.rotate(-0.16);
  ctx.scale(scale, scale);
  ctx.strokeStyle = tone;
  ctx.lineWidth = 6;
  roundRect(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.stroke();
  ctx.lineWidth = 2;
  roundRect(ctx, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 9);
  ctx.stroke();
  ctx.fillStyle = tone;
  ctx.font = `900 ${lines.length > 1 ? 54 : 64}px ${MONO}`;
  tgCenter(ctx, lines[0], 0, lines.length > 1 ? -6 : 22);
  if (lines[1]) {
    ctx.font = `800 26px ${MONO}`;
    tgCenter(ctx, lines[1], 0, 42);
  }
  ctx.restore();
  if (p < 0.5) {
    // dust ring where it hit
    const f = p / 0.5;
    ctx.save();
    ctx.strokeStyle = tone;
    ctx.globalAlpha *= (1 - f) * 0.35;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.6 + f * 90, h * 0.6 + f * 60, -0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function tgShake(p: number, amp = 5): number {
  return p >= 0 && p < 0.35 ? Math.sin(p * 44) * (1 - p / 0.35) * amp : 0;
}

/** Horizontal bar with a label and a value. */
function tgBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  label: string,
  value: number,
  shown: number,
  tone: string
) {
  ctx.font = `600 16px ${SANS}`;
  ctx.fillStyle = C_INK;
  ctx.fillText(label, x, y - 10);
  fillRoundRect(ctx, x, y, w, 22, 11, "#efe5d0");
  if (shown > 0) fillRoundRect(ctx, x, y, Math.max(22, w * value * shown), 22, 11, tone);
  ctx.font = `800 22px ${MONO}`;
  ctx.fillStyle = tone;
  ctx.fillText((value * shown).toFixed(2), x + w + 16, y + 19);
}

// ===========================================================================
// Real data from the blog post "Paid by the Word" (app/components/telegraph/data.json):
// SQuAD passage p00845 (Sunnyside), clerk Qwen3-0.6B + LoRA, reader frozen Qwen3-1.7B.
// ===========================================================================
const TG_PASSAGE =
  "The neighborhood of Sunnyside is on Fresno's far southeast side, bounded by Chestnut Avenue to the West. Its major thoroughfares are Kings Canyon Avenue and Clovis Avenue. Although parts of Sunnyside are within the City of Fresno, much of the neighborhood is a \"county island\" within Fresno County. Largely developed in the 1950s through the 1970s, it has recently experienced a surge in new home construction. It is also the home of the Sunnyside Country Club, which maintains a golf course designed by William P. Bell.";
// word ranges (inclusive) of the five gold answers in the passage, by whitespace word index
const TG_GOLD: [number, number][] = [
  [6, 9], // Fresno's far southeast side
  [20, 25], // Kings Canyon Avenue and Clovis Avenue
  [52, 56], // 1950s through the 1970s
  [74, 76], // Sunnyside Country Club
  [83, 85], // William P. Bell
];
// SFT at a 12-word budget: 15 words by the judge's count (it splits 1950s-1970s in two)
const TG_SFT: [string, number][] = [
  ["Sunnyside,", 1], ["Fresno,", 1], ["SE,", 1], ["1950s-1970s,", 2], ["county", 1], ["island,", 1],
  ["Sunnyside", 1], ["Country", 1], ["Club,", 1], ["William", 1], ["P.", 1], ["Bell", 1], ["golf", 1], ["course.", 1],
];
// length relative to the budget (words), share of test telegrams; edge bins hold everything beyond them
const TG_HIST: Record<string, Record<number, number>> = {
  sft: { [-17]: 0.003, [-15]: 0.007, [-14]: 0.017, [-13]: 0.007, [-12]: 0.01, [-11]: 0.013, [-10]: 0.02, [-9]: 0.037, [-8]: 0.033, [-7]: 0.027, [-6]: 0.02, [-5]: 0.04, [-4]: 0.053, [-3]: 0.06, [-2]: 0.05, [-1]: 0.037, 0: 0.043, 1: 0.057, 2: 0.053, 3: 0.043, 4: 0.063, 5: 0.043, 6: 0.053, 7: 0.02, 8: 0.017, 9: 0.04, 10: 0.133 },
  ppo: { [-19]: 0.003, [-18]: 0.003, [-17]: 0.007, [-16]: 0.003, [-15]: 0.008, [-14]: 0.009, [-13]: 0.012, [-12]: 0.017, [-11]: 0.02, [-10]: 0.02, [-9]: 0.017, [-8]: 0.036, [-7]: 0.026, [-6]: 0.042, [-5]: 0.036, [-4]: 0.053, [-3]: 0.049, [-2]: 0.059, [-1]: 0.05, 0: 0.043, 1: 0.042, 2: 0.047, 3: 0.043, 4: 0.06, 5: 0.044, 6: 0.04, 7: 0.029, 8: 0.026, 9: 0.019, 10: 0.138 },
  grpo: { [-20]: 0.001, [-18]: 0.002, [-17]: 0.008, [-16]: 0.008, [-15]: 0.009, [-14]: 0.014, [-13]: 0.021, [-12]: 0.023, [-11]: 0.024, [-10]: 0.041, [-9]: 0.044, [-8]: 0.044, [-7]: 0.059, [-6]: 0.087, [-5]: 0.087, [-4]: 0.118, [-3]: 0.084, [-2]: 0.093, [-1]: 0.061, 0: 0.062, 1: 0.041, 2: 0.028, 3: 0.01, 4: 0.004, 5: 0.008, 6: 0.007, 7: 0.002, 8: 0.003, 9: 0.002, 10: 0.002 },
  dpo: { [-20]: 0.151, [-19]: 0.036, [-18]: 0.027, [-17]: 0.028, [-16]: 0.048, [-15]: 0.058, [-14]: 0.066, [-13]: 0.068, [-12]: 0.051, [-11]: 0.048, [-10]: 0.043, [-9]: 0.061, [-8]: 0.099, [-7]: 0.074, [-6]: 0.044, [-5]: 0.026, [-4]: 0.041, [-3]: 0.011, [-2]: 0.004, [-1]: 0.002, 0: 0.004, 1: 0.004, 5: 0.006 },
};
// share of the budget used, every 2 training steps (GRPO and PPO, mean of 3 seeds)
const TG_GRPO_USE = [1.17, 1.15, 1.14, 1.14, 1.1, 1.03, 0.93, 0.83, 0.73, 0.65, 0.62, 0.62, 0.64, 0.66, 0.71, 0.76, 0.79, 0.82, 0.83, 0.82, 0.81, 0.8, 0.79, 0.77, 0.75, 0.73, 0.72, 0.72, 0.72, 0.74, 0.75, 0.77, 0.78, 0.79, 0.78, 0.77, 0.77, 0.77, 0.77, 0.78, 0.78, 0.77, 0.77, 0.77, 0.77, 0.77, 0.77, 0.77, 0.76, 0.75, 0.74, 0.74, 0.75, 0.76, 0.77, 0.78, 0.79, 0.79, 0.8, 0.8, 0.79, 0.78, 0.78, 0.77, 0.76, 0.75, 0.75, 0.74, 0.74, 0.74, 0.74, 0.74, 0.74, 0.74, 0.73, 0.74, 0.74, 0.75, 0.76, 0.78, 0.78, 0.78, 0.78, 0.78, 0.78, 0.78, 0.78, 0.78, 0.79, 0.79, 0.8, 0.8, 0.79, 0.79, 0.78, 0.77, 0.77, 0.77, 0.77, 0.77, 0.77, 0.78, 0.77, 0.78, 0.77, 0.77, 0.77, 0.76, 0.75, 0.75, 0.74, 0.74, 0.74, 0.74, 0.74, 0.75, 0.75, 0.75, 0.75, 0.76, 0.75, 0.75, 0.75, 0.76, 0.76];
const TG_PPO_USE = [1.18, 1.14, 1.13, 1.11, 1.11, 1.1, 1.11, 1.12, 1.14, 1.14, 1.14, 1.12, 1.09, 1.09, 1.11, 1.13, 1.12, 1.14, 1.14, 1.12, 1.11, 1.13, 1.12, 1.11, 1.09, 1.08, 1.07, 1.06, 1.07, 1.09, 1.09, 1.1, 1.11, 1.12, 1.08, 1.08, 1.07, 1.07, 1.08, 1.11, 1.11, 1.12, 1.11, 1.08, 1.07, 1.08, 1.07, 1.08, 1.1, 1.12, 1.11, 1.11, 1.12, 1.1, 1.1, 1.09, 1.09, 1.06, 1.08, 1.08, 1.09, 1.09, 1.11, 1.1, 1.09, 1.09, 1.08, 1.06, 1.06, 1.07, 1.07, 1.08, 1.09, 1.1, 1.08, 1.1, 1.09, 1.09, 1.1, 1.12, 1.11, 1.12, 1.12, 1.1, 1.09, 1.08, 1.08, 1.08, 1.1, 1.11, 1.12, 1.12, 1.12, 1.12, 1.1, 1.11, 1.11, 1.12, 1.12, 1.13, 1.12, 1.12, 1.11, 1.1, 1.11, 1.1, 1.11, 1.1, 1.1, 1.08, 1.09, 1.08, 1.09, 1.09, 1.1, 1.09, 1.11, 1.11, 1.12, 1.14, 1.13, 1.12, 1.11, 1.12, 1.09];

// ===========================================================================
// ACT 0: The game: one word over pays zero (0.0 -> 9.6s)
// ===========================================================================
function renderAct0(ctx: CanvasRenderingContext2D, t: number) {
  const enter = easeOutExpo(t / 0.5);
  ctx.save();
  ctx.globalAlpha = enter;
  tgTitle(ctx, "Say it in 12 words, or get paid nothing", "A 0.6B clerk writes the telegram; a frozen 1.7B reader will answer 5 questions from it alone");

  const W = { x: 60, y: 136, w: 1160, h: 580 };
  tgWindow(ctx, W.x, W.y, W.w, W.h, "telegraph · clerk Qwen3-0.6B + LoRA · budget 12 words");

  // the passage, with the five answers the reader will be asked for
  ctx.font = `700 13px ${MONO}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("PASSAGE (SQuAD) · 86 WORDS", 92, 202);
  fillRoundRect(ctx, 88, 214, 490, 474, 16, "#f6eedd");
  const words = TG_PASSAGE.split(" ");
  ctx.font = `400 16.5px ${SERIF}`;
  const sp1 = ctx.measureText(" ").width;
  let x = 108;
  let y = 246;
  words.forEach((w, i) => {
    const ww = ctx.measureText(w).width;
    if (x + ww > 560) {
      x = 108;
      y += 29;
    }
    const g = TG_GOLD.findIndex(([a, b]) => i >= a && i <= b);
    if (g >= 0) {
      const on = easeOutExpo((t - 0.4 - g * 0.22) / 0.4);
      if (on > 0) {
        ctx.fillStyle = `rgba(233, 190, 92, ${0.55 * on})`;
        const last = i === TG_GOLD[g][1];
        ctx.fillRect(x - 1, y - 17, (ww + (last ? 2 : sp1 + 1)) * on, 24);
      }
    }
    ctx.fillStyle = C_INK;
    ctx.fillText(w, x, y);
    x += ww + sp1;
  });
  ctx.font = `600 14px ${SANS}`;
  ctx.fillStyle = C_BRASS;
  ctx.fillText("highlighted: what the 5 questions ask for", 108, 668);

  // the clerk's telegram (the SFT model), typed word by word
  ctx.font = `700 13px ${MONO}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("CLERK (after SFT)", 612, 202);
  const typedTok = Math.max(0, Math.min(TG_SFT.length, Math.floor((t - 1.3) / 0.21) + 1));
  let count = 0;
  ctx.font = `italic 400 28px ${SERIF}`;
  let wx = 612;
  let wy = 256;
  TG_SFT.slice(0, typedTok).forEach(([w, n]) => {
    count += n;
    const ww = ctx.measureText(w + " ").width;
    if (wx + ww > 1196) {
      wx = 612;
      wy += 42;
    }
    ctx.fillStyle = count > 12 ? C_RED : C_INK;
    ctx.fillText(w, wx, wy);
    if (n === 2) {
      ctx.save();
      ctx.font = `800 12px ${MONO}`;
      ctx.fillStyle = C_BRASS;
      ctx.fillText("counts as 2", wx, wy + 18);
      ctx.restore();
    }
    wx += ww;
  });
  if (typedTok > 0 && typedTok < TG_SFT.length && Math.floor(t * 3) % 2 === 0) {
    ctx.fillStyle = C_INK;
    ctx.fillRect(wx, wy - 24, 3, 30);
  }

  // the slots: 12, then 3 that spill over
  const CELL = 54;
  const GAP = 10;
  const SX = 612;
  const SY = 418;
  for (let i = 0; i < 15; i++) {
    const extra = i >= 12;
    if (extra && count <= i) continue;
    const col = extra ? 6 + (i - 12) : i % 6;
    const row = extra ? 1 : Math.floor(i / 6);
    const bx = SX + col * (CELL + GAP) + (extra ? 16 : 0);
    const by = SY + row * (CELL + GAP);
    const filled = i < count;
    const over = count > 12;
    const tone = extra || over ? C_RED : C_GREEN;
    fillRoundRect(ctx, bx, by, CELL, CELL, 10, filled ? (extra ? "#fbe3dc" : over ? "#fdf0ec" : "#eef6f1") : "#f3ebdc", filled ? tone : C_RULE, filled ? 2 : 1.2);
    ctx.font = `700 15px ${MONO}`;
    ctx.fillStyle = filled ? tone : "#b3a58c";
    tgCenter(ctx, String(i + 1), bx + CELL / 2, by + CELL / 2 + 6);
  }
  ctx.font = `800 50px ${MONO}`;
  ctx.fillStyle = count > 12 ? C_RED : C_INK;
  ctx.fillText(`${count} / 12`, 612, 628);
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("words, by the judge's count", 614, 662);

  // the gate drops between word 12 and word 13
  const GATE_AT = 6.0;
  const gate = easeOutBack(clamp01((t - GATE_AT) / 0.45));
  if (t >= GATE_AT) { // not `gate > 0`: easeOutBack(0) is ~1e-16, which drew the gate over the telegram from t = 0
    const gx = SX + 6 * (CELL + GAP) + 2;
    const gTop = lerp(170, 392, gate);
    fillRoundRect(ctx, gx - 5, gTop, 10, 160, 4, C_BRASS);
    ctx.fillStyle = C_INK;
    ctx.fillRect(gx - 12, gTop - 6, 24, 8);
    ctx.font = `800 12px ${MONO}`;
    ctx.fillStyle = C_BRASS;
    tgCenter(ctx, "GATE", gx, gTop - 14);
  }

  // the payout meter: answers are credited, then the gate takes it all back
  const meterOn = clamp01((t - 4.3) / 0.3);
  if (meterOn > 0) {
    ctx.save();
    ctx.globalAlpha = enter * meterOn;
    const MX = 850;
    const MY = 596;
    const MW = 340;
    const credit = 0.4 * easeOutCubic(clamp01((t - 4.5) / 1.1));
    const drain = easeInOutCubic(clamp01((t - GATE_AT - 0.5) / 1.6));
    const paid = credit * (1 - drain);
    const drained = drain > 0;
    ctx.font = `700 13px ${MONO}`;
    ctx.fillStyle = C_SEPIA;
    ctx.fillText(drained ? "REWARD PAID" : "ANSWERS WORTH (MEAN F1)", MX, MY);
    fillRoundRect(ctx, MX, MY + 14, MW, 26, 13, "#efe5d0");
    // ghost of what was lost
    if (drained) {
      ctx.save();
      ctx.globalAlpha *= 0.35;
      fillRoundRect(ctx, MX, MY + 14, MW * credit, 26, 13, C_RED);
      ctx.restore();
    }
    if (paid > 0.004) fillRoundRect(ctx, MX, MY + 14, Math.max(26, MW * paid), 26, 13, drained ? C_RED : C_GREEN);
    ctx.font = `800 46px ${MONO}`;
    ctx.fillStyle = drained ? C_RED : C_GREEN;
    tgRight(ctx, paid.toFixed(2), MX + MW, MY + 90);
    if (drain >= 1) {
      ctx.font = `600 15px ${SANS}`;
      ctx.fillStyle = C_RED;
      ctx.fillText("3 words over: 0.40 → 0", MX, MY + 84);
    }
    ctx.restore();
  }
  ctx.restore();
}

// ===========================================================================
// ACT 1: The reader grades GRPO's telegram (1A), then the cliff (1B) (9.6 -> 20.8s)
// ===========================================================================
function renderAct1(ctx: CanvasRenderingContext2D, t: number) {
  if (t < 15.2) {
    const lt = t - 9.6;
    const enter = easeOutExpo(lt / 0.45);
    ctx.save();
    ctx.globalAlpha = enter;
    tgTitle(ctx, "The reader is the judge", "After GRPO: 10 words, under budget. The frozen reader answers from the telegram alone.");

    ctx.font = `700 13px ${MONO}`;
    ctx.fillStyle = C_SEPIA;
    ctx.fillText("GRPO'S TELEGRAM · 10 / 12 WORDS", 64, 166);
    drawPaperCard(ctx, 60, 178, 400, 196, C_TAPE, "#d6bf8a", 8);
    ctx.font = `italic 400 25px ${SERIF}`;
    ctx.fillStyle = C_INK;
    ["Sunnyside, Fresno,", "1950s–1970s, Sunnyside", "Country Club, William P. Bell."].forEach((l, i) => ctx.fillText(l, 84, 236 + i * 40));
    drawPaperCard(ctx, 60, 404, 400, 160, C_KRAFT, "#b99c6b", 8);
    ctx.strokeStyle = "#b99c6b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(60, 404);
    ctx.lineTo(260, 496);
    ctx.lineTo(460, 404);
    ctx.stroke();
    ctx.fillStyle = C_RED;
    ctx.beginPath();
    ctx.arc(260, 496, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 11px ${MONO}`;
    ctx.fillStyle = "#fbe9df";
    tgCenter(ctx, "SEALED", 260, 500);
    ctx.font = `600 15px ${SANS}`;
    ctx.fillStyle = C_SEPIA;
    ctx.fillText("The reader never sees the passage", 84, 594);

    const W = { x: 500, y: 140, w: 720, h: 470 };
    tgWindow(ctx, W.x, W.y, W.w, W.h, "reader · frozen Qwen3-1.7B");
    const rows = [
      { q: "Where in Fresno?", a: "Fresno", f1: 0, why: "never written" },
      { q: "Its two major roads?", a: "unknown", f1: 0, why: "never written" },
      { q: "When was it built up?", a: "1950s–1970s", f1: 0, why: "right, scored 0" },
      { q: "Where is the club?", a: "Fresno", f1: 0, why: "reader got it wrong" },
      { q: "Who designed the course?", a: "William P. Bell", f1: 1, why: "" },
    ];
    rows.forEach((r, i) => {
      const at = 0.5 + i * 0.68;
      const on = clamp01((lt - at) / 0.3);
      const active = lt >= at && lt < at + 0.68;
      const ry = W.y + 54 + i * 80;
      if (active) fillRoundRect(ctx, W.x + 14, ry, W.w - 28, 72, 12, "#fbf1dc");
      ctx.font = `600 18px ${SANS}`;
      ctx.fillStyle = on > 0 ? C_INK : "#b3a58c";
      ctx.fillText(`${i + 1}. ${r.q}`, W.x + 30, ry + 32);
      if (on <= 0) return;
      ctx.save();
      ctx.globalAlpha = enter * on;
      ctx.font = `700 20px ${MONO}`;
      ctx.fillStyle = r.f1 ? C_GREEN : C_COBALT;
      ctx.fillText(r.a, W.x + 290, ry + 32);
      if (r.why) {
        ctx.font = `600 14px ${SANS}`;
        ctx.fillStyle = C_RED;
        ctx.fillText(r.why, W.x + 290, ry + 56);
      }
      const pop = easeOutBack(clamp01((lt - at - 0.15) / 0.35));
      ctx.translate(W.x + W.w - 86, ry + 36);
      ctx.scale(pop, pop);
      const tone = r.f1 ? C_GREEN : C_RED;
      fillRoundRect(ctx, -52, -22, 104, 44, 22, "#fffdf8", tone, 2.2);
      ctx.font = `800 21px ${MONO}`;
      ctx.fillStyle = tone;
      tgCenter(ctx, r.f1.toFixed(2), 0, 8);
      ctx.restore();
    });

    const fill = easeOutExpo((lt - 4.0) / 0.9);
    ctx.globalAlpha = enter * clamp01((lt - 3.8) / 0.3);
    ctx.font = `600 17px ${SANS}`;
    ctx.fillStyle = C_INK;
    ctx.fillText("Reward = average F1", 500, 652);
    fillRoundRect(ctx, 500, 668, 560, 26, 13, "#efe5d0");
    fillRoundRect(ctx, 500, 668, Math.max(26, 560 * 0.2 * fill), 26, 13, C_BRASS);
    ctx.font = `800 48px ${SERIF}`;
    ctx.fillStyle = C_BRASS;
    ctx.fillText((0.2 * fill).toFixed(2), 1090, 698);
    ctx.restore();
    return;
  }

  // 1B: the cliff. Each lane is one method's telegram lengths; what lands past the edge falls off.
  const lt = t - 15.2;
  const enter = easeOutExpo(lt / 0.45);
  ctx.save();
  ctx.globalAlpha = enter;
  tgTitle(ctx, "Walking the edge", "Telegram length minus the budget, over 300 test passages. Past the edge pays zero.");

  const EDGE = 820;
  const UNIT = 24;
  const kx = (k: number) => EDGE + k * UNIT;
  const lanes = [
    { m: "sft", name: "SFT", stand: "+1", over: "52%", tone: C_SEPIA },
    { m: "ppo", name: "PPO", stand: "0", over: "49%", tone: C_SEPIA },
    { m: "grpo", name: "GRPO", stand: "−4", over: "11%", tone: C_GREEN },
    { m: "dpo", name: "DPO", stand: "−12", over: "1%", tone: C_COBALT },
  ];
  // the edge
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = C_RED;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(EDGE + UNIT / 2, 150);
  ctx.lineTo(EDGE + UNIT / 2, 690);
  ctx.stroke();
  ctx.restore();
  ctx.font = `800 14px ${MONO}`;
  ctx.fillStyle = C_RED;
  ctx.fillText("the budget", EDGE + UNIT / 2 + 10, 162);
  ctx.font = `600 13px ${MONO}`;
  ctx.fillStyle = C_SEPIA;
  [-20, -12, -4, 0, 10].forEach((k) => tgCenter(ctx, k > 0 ? `+${k}` : String(k), kx(k) + UNIT / 2, 712));
  ctx.fillText("words vs budget", 140, 712);

  lanes.forEach((L, li) => {
    const base = 260 + li * 120;
    const at = 0.3 + li * 0.55;
    const grow = easeOutCubic(clamp01((lt - at) / 0.6));
    if (grow <= 0) return;
    // the ledge
    ctx.fillStyle = "#e6d9bf";
    ctx.fillRect(kx(-20), base, EDGE + UNIT - kx(-20), 6);
    ctx.font = `800 22px ${SANS}`;
    ctx.fillStyle = L.tone === C_SEPIA ? C_INK : L.tone;
    tgRight(ctx, L.name, kx(-20) - 18, base - 6);
    const hist = TG_HIST[L.m];
    const fallT = lt - at - 0.75;
    Object.entries(hist).forEach(([ks, p]) => {
      const k = Number(ks);
      const h = Math.min(98, p * 820) * grow;
      const bx = kx(k) + 2;
      let by = base - h;
      let rot = 0;
      let alpha = 1;
      const past = k > 0;
      if (past && fallT > 0) {
        const f = fallT + hash01(k, li) * 0.15;
        by += 420 * f * f;
        rot = f * (0.6 + hash01(k, li + 7));
        alpha = clamp01(1 - f * 0.9);
      }
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = enter * alpha;
      ctx.translate(bx + (UNIT - 4) / 2, by + h / 2);
      ctx.rotate(rot);
      ctx.fillStyle = past ? C_RED : L.tone === C_SEPIA ? "#9c8a6c" : L.tone;
      ctx.fillRect(-(UNIT - 4) / 2, -h / 2, UNIT - 4, h);
      ctx.restore();
    });
    // where it stands, and how often it falls
    const lab = clamp01((lt - at - 0.9) / 0.4);
    if (lab > 0) {
      ctx.save();
      ctx.globalAlpha = enter * lab;
      ctx.font = `800 20px ${MONO}`;
      ctx.fillStyle = Number(L.over.replace("%", "")) > 20 ? C_RED : C_GREEN;
      ctx.fillText(`${L.over} fall off`, EDGE + 60, base - 8);
      ctx.font = `600 14px ${SANS}`;
      ctx.fillStyle = C_SEPIA;
      ctx.fillText(`stands at ${L.stand}`, EDGE + 60, base + 16);
      ctx.restore();
    }
  });
  ctx.restore();
}

// ===========================================================================
// ACT 2: How they got there (20.8 -> 35.4s)
//   2A GRPO lurches short then settles; PPO stays over · 2B the worse telegram gets paid · 2C DPO and PPO
// ===========================================================================
function renderAct2(ctx: CanvasRenderingContext2D, t: number) {
  const lt = t - 20.8;
  const fadeIn = (a: number) => easeOutExpo((lt - a) / 0.45);

  if (lt < 5.2) {
    ctx.save();
    ctx.globalAlpha = fadeIn(0) * (1 - clamp01((lt - 4.9) / 0.3));
    tgTitle(ctx, "GRPO lurches short, then settles", "Share of the budget used, over 250 training steps (mean of 3 seeds)");
    const G = { x0: 150, x1: 1180, y0: 640, y1: 170 };
    const vy = (u: number) => lerp(G.y0, G.y1, (u - 0.5) / 0.75);
    // over budget zone
    ctx.fillStyle = "rgba(184, 55, 38, 0.07)";
    ctx.fillRect(G.x0, vy(1.25), G.x1 - G.x0, vy(1.0) - vy(1.25));
    ctx.strokeStyle = C_RED;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(G.x0, vy(1));
    ctx.lineTo(G.x1, vy(1));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 14px ${MONO}`;
    ctx.fillStyle = C_RED;
    ctx.fillText("over budget: paid 0", G.x0 + 10, vy(1) - 12);
    ctx.fillStyle = C_SEPIA;
    [0.6, 0.8, 1.0, 1.2].forEach((u) => tgRight(ctx, `${Math.round(u * 100)}%`, G.x0 - 14, vy(u) + 5));
    ctx.fillText("step 0", G.x0, G.y0 + 34);
    tgRight(ctx, "step 250", G.x1, G.y0 + 34);
    const drawLine = (arr: number[], p: number, tone: string, w: number) => {
      const n = Math.max(2, Math.floor(arr.length * p));
      ctx.strokeStyle = tone;
      ctx.lineWidth = w;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const x = lerp(G.x0, G.x1, k / (arr.length - 1));
        if (k === 0) ctx.moveTo(x, vy(arr[k]));
        else ctx.lineTo(x, vy(arr[k]));
      }
      ctx.stroke();
      return [lerp(G.x0, G.x1, (n - 1) / (arr.length - 1)), vy(arr[n - 1])];
    };
    const gp = easeInOutCubic(clamp01((lt - 0.4) / 2.6));
    const pp = easeInOutCubic(clamp01((lt - 2.9) / 1.4));
    if (pp > 0) {
      ctx.globalAlpha = fadeIn(0) * 0.8;
      const [px, py] = drawLine(TG_PPO_USE, pp, "#b3a58c", 3);
      if (pp > 0.95) {
        ctx.font = `700 16px ${SANS}`;
        ctx.fillStyle = C_SEPIA;
        tgRight(ctx, "PPO stays over the edge", px, py - 14);
      }
      ctx.globalAlpha = fadeIn(0) * (1 - clamp01((lt - 4.9) / 0.3));
    }
    const [gx, gy] = drawLine(TG_GRPO_USE, gp, C_GREEN, 5);
    ctx.fillStyle = C_GREEN;
    ctx.beginPath();
    ctx.arc(gx, gy, 7, 0, Math.PI * 2);
    ctx.fill();
    // the lurch at step ~20
    if (gp > 0.1) {
      const lx = lerp(G.x0, G.x1, 10 / 124);
      ctx.font = `700 16px ${SANS}`;
      ctx.fillStyle = C_GREEN;
      ctx.fillText("62% by step 20: any short telegram beats every long one", lx + 14, vy(0.62) + 30);
    }
    if (gp > 0.98) {
      ctx.font = `800 20px ${MONO}`;
      ctx.fillStyle = C_GREEN;
      tgRight(ctx, "settles near 76%", G.x1, vy(0.76) + 34);
    }
    ctx.restore();
    return;
  }

  if (lt < 10.2) {
    const bt = lt - 5.2;
    ctx.save();
    ctx.globalAlpha = easeOutExpo(bt / 0.45) * (1 - clamp01((bt - 4.7) / 0.3));
    tgTitle(ctx, "The worse telegram is the one that gets paid", "Super Bowl 50, budget 20 words");
    const cards = [
      { who: "SFT", words: "23 words", text: ["… Santa Clara, CA.", "Golden anniversary,", "Roman numerals suspended."], f1: "0.56", paid: "PAID 0", tone: C_RED, x: 60 },
      { who: "GRPO", words: "13 words", text: ["Super Bowl 50, 2016,", "Denver Broncos 24–10,", "Santa Clara, AFC, 7 Feb."], f1: "0.47", paid: "PAID 0.47", tone: C_GREEN, x: 660 },
    ];
    cards.forEach((c, i) => {
      const on = easeOutExpo((bt - 0.2 - i * 0.4) / 0.5);
      if (on <= 0) return;
      ctx.save();
      ctx.globalAlpha *= on;
      ctx.translate(0, (1 - on) * 30);
      drawPaperCard(ctx, c.x, 150, 560, 300, C_TAPE, "#d6bf8a", 12);
      ctx.font = `800 22px ${SANS}`;
      ctx.fillStyle = C_INK;
      ctx.fillText(c.who, c.x + 28, 192);
      ctx.font = `700 18px ${MONO}`;
      ctx.fillStyle = c.tone;
      tgRight(ctx, c.words, c.x + 532, 192);
      ctx.font = `italic 400 30px ${SERIF}`;
      ctx.fillStyle = C_INK;
      c.text.forEach((l, k) => ctx.fillText(l, c.x + 28, 258 + k * 48));
      ctx.restore();
      const q = clamp01((bt - 1.4 - i * 0.3) / 0.4);
      if (q > 0) {
        ctx.save();
        ctx.globalAlpha *= q;
        ctx.font = `600 16px ${SANS}`;
        ctx.fillStyle = C_SEPIA;
        ctx.fillText("answers worth", c.x + 10, 506);
        ctx.font = `800 44px ${MONO}`;
        ctx.fillStyle = C_INK;
        ctx.fillText(c.f1, c.x + 10, 556);
        ctx.restore();
      }
      tgStamp(ctx, c.x + 400, 560, [c.paid], c.tone, bt - 2.2 - i * 0.45, 260, 100);
    });
    const note = clamp01((bt - 3.4) / 0.4);
    ctx.globalAlpha *= note;
    ctx.font = `600 18px ${SANS}`;
    ctx.fillStyle = C_INK;
    ctx.fillText("GRPO dropped the theme (“golden anniversary”) in the step-50 lurch and never got it back.", 60, 686);
    ctx.restore();
    return;
  }

  // 2C: DPO learns "shorter"; PPO barely moves
  const ct = lt - 10.2;
  ctx.save();
  ctx.globalAlpha = easeOutExpo(ct / 0.45);
  tgTitle(ctx, "DPO backs off too far. PPO never moves.", "Same data, same reader, different ways of learning from it");
  // DPO: the Mombasa telegram leaves 7 of 12 words unspent
  drawPaperCard(ctx, 60, 150, 560, 520, "#fffdf8", C_COBALT, 14);
  ctx.font = `800 24px ${SANS}`;
  ctx.fillStyle = C_COBALT;
  ctx.fillText("DPO", 88, 194);
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("Trained on best-vs-worst pairs; the chosen one", 88, 228);
  ctx.fillText("was the shorter one 85% of the time.", 88, 250);
  ctx.font = `italic 400 26px ${SERIF}`;
  ctx.fillStyle = C_INK;
  ctx.fillText("Mombasa, 15th cent., trade, Zanzibar.", 88, 318);
  for (let i = 0; i < 12; i++) {
    const bx = 88 + (i % 6) * 84;
    const by = 360 + Math.floor(i / 6) * 76;
    const used = i < 5;
    const blink = !used && Math.floor((ct + i * 0.1) * 2.5) % 2 === 0 ? 0.55 : 1;
    ctx.save();
    ctx.globalAlpha *= used ? 1 : blink;
    fillRoundRect(ctx, bx, by, 70, 60, 10, used ? "#e9eef7" : "#f6f1e6", used ? C_COBALT : C_RULE, used ? 2 : 1.4);
    ctx.restore();
  }
  ctx.font = `800 22px ${MONO}`;
  ctx.fillStyle = C_COBALT;
  ctx.fillText("5 of 12 words · 7 unspent · F1 0", 88, 560);
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("At budget 30 it knew the voyager, Barbosa. At 12, gone.", 88, 600);
  ctx.fillText("Its policy ends up using about half the budget.", 88, 626);

  // PPO: a needle that never leaves where SFT left it
  const on = easeOutExpo((ct - 0.6) / 0.5);
  ctx.globalAlpha *= on;
  drawPaperCard(ctx, 660, 150, 560, 520, "#fffdf8", "#b3a58c", 14);
  ctx.font = `800 24px ${SANS}`;
  ctx.fillStyle = C_INK;
  ctx.fillText("PPO", 688, 194);
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("One reward at the very end; the critic never learns", 688, 228);
  ctx.fillText("to explain it (explained variance ≈ 0 for 250 steps).", 688, 250);
  const cx = 940;
  const cy = 480;
  ctx.strokeStyle = "#e6d9bf";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, 150, Math.PI, 2 * Math.PI);
  ctx.stroke();
  ctx.font = `600 14px ${MONO}`;
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("SFT", cx - 196, cy + 6);
  ctx.fillText("GRPO", cx + 162, cy + 6);
  const wob = Math.sin(ct * 9) * 0.02;
  const ang = Math.PI + 0.025 + wob;
  ctx.strokeStyle = C_INK;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * 136, cy + Math.sin(ang) * 136);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.fillStyle = C_INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `800 22px ${MONO}`;
  ctx.fillStyle = C_INK;
  tgCenter(ctx, "drift from SFT: 1/60 of GRPO's", cx, cy + 66);
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = C_SEPIA;
  tgCenter(ctx, "On Super Bowl it rewrites the same 23-word telegram.", cx, cy + 100);
  ctx.restore();
}

// ===========================================================================
// ACT 3: Scoreboard (3A) and where it still fails (3B) (35.4 -> 45.6s)
// ===========================================================================
function renderAct3(ctx: CanvasRenderingContext2D, t: number) {
  const lt = t - 35.4;
  if (lt < 5.2) {
    ctx.save();
    ctx.globalAlpha = easeOutExpo(lt / 0.45) * (1 - clamp01((lt - 4.9) / 0.3));
    tgTitle(ctx, "GRPO beats truncation at every budget", "Mean reward on 300 test passages, frozen 1.7B reader (3 seeds)");
    const SCORE: Record<string, [number, number, number]> = {
      truncate: [0.132, 0.213, 0.271],
      sft: [0.079, 0.141, 0.213],
      ppo: [0.091, 0.154, 0.233],
      dpo: [0.169, 0.217, 0.258],
      grpo: [0.225, 0.276, 0.337],
    };
    const methods = [
      { k: "truncate", name: "first N words", tone: "#8f7f66" },
      { k: "sft", name: "SFT", tone: "#cdbd9f" },
      { k: "ppo", name: "PPO", tone: "#cdbd9f" },
      { k: "dpo", name: "DPO", tone: "#9fb3d2" },
      { k: "grpo", name: "GRPO", tone: C_GREEN },
    ];
    const BASE = 640;
    const SC = 1200;
    [12, 20, 30].forEach((budget, bi) => {
      const gx = 140 + bi * 370;
      ctx.font = `800 20px ${MONO}`;
      ctx.fillStyle = C_INK;
      tgCenter(ctx, `${budget} words`, gx + 140, BASE + 36);
      methods.forEach((m, mi) => {
        const v = SCORE[m.k][bi];
        const grow = easeOutCubic(clamp01((lt - 0.4 - bi * 0.25 - mi * 0.08) / 0.8));
        const h = v * SC * grow;
        const bx = gx + mi * 58;
        fillRoundRect(ctx, bx, BASE - h, 46, h, 6, m.tone);
        if (grow > 0.95 && (m.k === "grpo" || m.k === "truncate")) {
          ctx.font = `700 14px ${MONO}`;
          ctx.fillStyle = m.k === "grpo" ? C_GREEN : C_SEPIA;
          tgCenter(ctx, v.toFixed(2), bx + 23, BASE - h - 10);
        }
      });
    });
    ctx.strokeStyle = C_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, BASE);
    ctx.lineTo(1200, BASE);
    ctx.stroke();
    methods.forEach((m, mi) => {
      fillRoundRect(ctx, 140 + mi * 170, 150, 18, 18, 4, m.tone);
      ctx.font = `600 15px ${SANS}`;
      ctx.fillStyle = C_INK;
      ctx.fillText(m.name, 166 + mi * 170, 165);
    });
    const badge = easeOutBack(clamp01((lt - 1.9) / 0.45));
    if (badge > 0) {
      ctx.save();
      ctx.translate(380, 290);
      ctx.scale(badge, badge);
      fillRoundRect(ctx, -110, -44, 220, 88, 16, C_GREEN);
      ctx.font = `800 40px ${MONO}`;
      ctx.fillStyle = "#fffdf8";
      tgCenter(ctx, "+70%", 0, 4);
      ctx.font = `600 14px ${SANS}`;
      tgCenter(ctx, "over truncation at 12", 0, 30);
      ctx.restore();
    }
    const avg = clamp01((lt - 2.6) / 0.4);
    ctx.globalAlpha *= avg;
    ctx.font = `700 18px ${SANS}`;
    ctx.fillStyle = C_GREEN;
    ctx.fillText("+36% on average · one greedy telegram beats the base model's best of 8", 140, 716);
    ctx.restore();
    return;
  }

  // 3B: where GRPO's answers go
  const bt = lt - 5.2;
  ctx.save();
  ctx.globalAlpha = easeOutExpo(bt / 0.45);
  tgTitle(ctx, "Where it still fails", "Every question GRPO's telegrams were asked, by what happened to it");
  const segs = [
    { v: 0.313, name: "answered", tone: C_GREEN },
    { v: 0.432, name: "never written", tone: "#cdbd9f" },
    { v: 0.125, name: "reader missed it", tone: C_BRASS },
    { v: 0.101, name: "over budget", tone: C_RED },
    { v: 0.025, name: "scored wrong", tone: C_COBALT },
  ];
  const X0 = 60;
  const WID = 1160;
  let acc = 0;
  segs.forEach((s, i) => {
    const grow = easeOutCubic(clamp01((bt - 0.3 - i * 0.22) / 0.5));
    const x = X0 + acc * WID;
    const w = s.v * WID * grow;
    if (w > 0) fillRoundRect(ctx, x + 2, 170, Math.max(4, w - 4), 90, 8, s.tone);
    if (grow > 0.9 && s.v > 0.09) {
      ctx.font = `800 26px ${MONO}`;
      ctx.fillStyle = i === 1 ? C_INK : "#fffdf8";
      ctx.fillText(`${Math.round(s.v * 100)}%`, x + 16, 210);
      ctx.font = `600 15px ${SANS}`;
      ctx.fillText(s.name, x + 16, 240);
    }
    acc += s.v;
  });
  const notes = [
    { h: "Names kept, relations dropped", s: "“Sunnyside, Fresno, … Country Club” never says whose club it is." },
    { h: "A word or three over", s: "The counter splits “2006–2008” in two, and nobody tells the clerk." },
  ];
  notes.forEach((n, i) => {
    const on = easeOutExpo((bt - 1.6 - i * 0.4) / 0.5);
    if (on <= 0) return;
    ctx.save();
    ctx.globalAlpha *= on;
    drawPaperCard(ctx, 60 + i * 590, 300, 570, 130, "#fffdf8", "#d8cbb2", 12);
    ctx.font = `700 20px ${SERIF}`;
    ctx.fillStyle = C_INK;
    ctx.fillText(n.h, 84 + i * 590, 344);
    ctx.font = `400 16px ${SANS}`;
    ctx.fillStyle = C_SEPIA;
    ctx.fillText(n.s, 84 + i * 590, 384);
    ctx.restore();
  });
  // silence gets filled
  const on = easeOutExpo((bt - 2.6) / 0.5);
  if (on > 0) {
    ctx.globalAlpha *= on;
    drawPaperCard(ctx, 60, 460, 1160, 220, C_TAPE, "#d6bf8a", 14);
    ctx.font = `700 15px ${MONO}`;
    ctx.fillStyle = C_SEPIA;
    ctx.fillText("SILENCE GETS FILLED · DPO, MOMBASA, 12 WORDS", 88, 500);
    ctx.font = `italic 400 26px ${SERIF}`;
    ctx.fillStyle = C_INK;
    ctx.fillText("The telegram leaves out the voyager. Asked who it was, the reader says:", 88, 552);
    const pop = easeOutBack(clamp01((bt - 3.3) / 0.4));
    ctx.save();
    ctx.translate(640, 628);
    ctx.scale(pop, pop);
    ctx.font = `700 56px ${SERIF}`;
    ctx.fillStyle = C_RED;
    tgCenter(ctx, "“Beyonce”", 0, 18);
    ctx.restore();
  }
  ctx.restore();
}

// ===========================================================================
// ACT 4: telegraph-rl Sunlit Letterpress Poster Finale (45.6 -> 51.0s)
// ===========================================================================
function renderAct4(ctx: CanvasRenderingContext2D, t: number) {
  const finaleT = t - 45.6;
  const enter = easeOutExpo(finaleT / 0.55);
  ctx.save();
  ctx.globalAlpha = enter;

  drawPaperCard(ctx, 48, 36, LOGICAL_W - 96, LOGICAL_H - 72, C_SHEET, "#b8a789", 6);
  ctx.strokeStyle = C_INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(64, 52, LOGICAL_W - 128, LOGICAL_H - 104);
  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.strokeRect(72, 60, LOGICAL_W - 144, LOGICAL_H - 120);

  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("PYTORCH FROM SCRATCH  ·  BUDGET-CONSTRAINED RL ON QWEN3", 98, 98);

  ctx.font = "700 58px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("telegraph-rl", 98, 166);

  ctx.font = "400 20px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText(
    "A 0.6B clerk learns where to stand under a hard word budget, and RL beats truncation.",
    98,
    206
  );

  fillRoundRect(ctx, 98, 240, LOGICAL_W - 196, 326, 4, C_CREAM, C_RULE, 1.4);
  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("12-WORD BUDGET  ·  MEAN REWARD ON 300 SQuAD PASSAGES  ·  FROZEN 1.7B READER", 124, 274);

  const trackX = 124;
  const trackW = 680;
  const MAXV = 0.25;
  for (let g = 1; g <= 5; g++) {
    const gx = trackX + (trackW * g) / 5;
    ctx.strokeStyle = "rgba(160, 142, 110, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, 290);
    ctx.lineTo(gx, 548);
    ctx.stroke();
  }
  const barAnim = easeOutExpo(finaleT / 1.4);
  const rows = [
    { label: "Base model, prompted", v: 0.019, tone: "#b3a58c" },
    { label: "SFT on 548 teacher telegrams", v: 0.079, tone: "#9c8a6c" },
    { label: "First 12 words (truncate)", v: 0.132, tone: C_RED },
    { label: "GRPO (Qwen3-0.6B + LoRA)", v: 0.225, tone: C_GREEN },
  ];
  rows.forEach((r, i) => {
    const y = 300 + i * 64;
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillStyle = C_INK;
    ctx.fillText(r.label, trackX, y + 14);
    fillRoundRect(ctx, trackX, y + 24, trackW, 22, 3, "#efe6d3");
    fillRoundRect(ctx, trackX, y + 24, Math.max(10, (trackW * r.v * barAnim) / MAXV), 22, 3, r.tone);
    ctx.font = "800 20px ui-monospace, Menlo, monospace";
    ctx.fillStyle = r.tone;
    ctx.fillText(r.v.toFixed(2), 832, y + 42);
  });
  const badge = easeOutBack(clamp01((finaleT - 1.2) / 0.5));
  if (badge > 0) {
    ctx.save();
    ctx.translate(1030, 420);
    ctx.scale(badge, badge);
    fillRoundRect(ctx, -110, -62, 220, 124, 14, C_GREEN);
    ctx.font = "800 44px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#fffdf8";
    ctx.textAlign = "center";
    ctx.fillText("+70%", 0, 4);
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText("GRPO over truncation", 0, 30);
    ctx.fillText("+36% across budgets", 0, 50);
    ctx.textAlign = "left";
    ctx.restore();
  }

  const stamps = [
    { label: "Qwen3 + LoRA from scratch", tone: C_BRASS, cx: 224, w: 256 },
    { label: "HF Logit Parity < 1e-4", tone: C_COBALT, cx: 496, w: 252 },
    { label: "SFT · GRPO · DPO · PPO", tone: C_GREEN, cx: 764, w: 250 },
    { label: "Hard gate × reader F1", tone: C_RED, cx: 1044, w: 278 },
  ];
  stamps.forEach((st) => {
    fillRoundRect(ctx, st.cx - st.w / 2, 598, st.w, 42, 4, C_CREAM, st.tone, 1.5);
    ctx.font = "700 13px ui-monospace, Menlo, monospace";
    ctx.fillStyle = st.tone;
    const tw = ctx.measureText(st.label).width;
    ctx.fillText(st.label, st.cx - tw / 2, 624);
  });

  ctx.restore();
}

// ===========================================================================
// CONTROLLER FACTORY (Retina 2D Canvas, sunlit archival paper aesthetic)
// ===========================================================================
/** Shot changes inside acts (film seconds); paintFrame pans between the two shots. */
const SHOT_CUTS = [15.2, 26.0, 31.0, 40.6];

/** Pure frame painter: no DOM, so `v4r frames` / `v4r check` can render it headless. */
function paintFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  cssW: number,
  cssH: number,
  guardAge: number
) {
  const act = actFromTime(t);


  const paperGrad = ctx.createRadialGradient(
    cssW * 0.5,
    cssH * 0.35,
    0,
    cssW * 0.5,
    cssH * 0.5,
    Math.max(cssW, cssH) * 0.72
  );
  paperGrad.addColorStop(0, "#f7f1e3");
  paperGrad.addColorStop(1, "#eae0cb");
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, cssW, cssH);

  const scale = Math.min(cssW / LOGICAL_W, cssH / LOGICAL_H);
  const ox = (cssW - LOGICAL_W * scale) / 2;
  const oy = (cssH - LOGICAL_H * scale) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const drawAt = (tt: number) => {
    const a = actFromTime(tt);
    if (a === 0) renderAct0(ctx, tt);
    else if (a === 1) renderAct1(ctx, tt);
    else if (a === 2) renderAct2(ctx, tt);
    else if (a === 3) renderAct3(ctx, tt);
    else renderAct4(ctx, tt);
  };
  // slow camera drift: the frame is never a still slide, even while the viewer reads
  const a0 = ACT_START_TIMES[act];
  const a1 = act < 4 ? ACT_START_TIMES[act + 1] : TOTAL_DURATION;
  const drift = 1 + 0.014 * clamp01((t - a0) / (a1 - a0));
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

export function createTelegraphScene(
  canvas: HTMLCanvasElement,
  callbacks: TelegraphSceneCallbacks
): TelegraphSceneController | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let cssW = 900;
  let cssH = 560;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const updateSize = () => {
    const parent = canvas.parentElement;
    cssW = parent?.clientWidth || canvas.clientWidth || 900;
    cssH = parent?.clientHeight || canvas.clientHeight || 560;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
  };
  updateSize();
  const resizeObserver = new ResizeObserver(updateSize);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
  else resizeObserver.observe(canvas);

  let timelineTime = 0;
  let isPlaying = true;
  let lastAct: TelegraphActIndex = 0;
  let lastNow = performance.now();
  let guardTriggeredAt = -10;
  let rafId = 0;

  const drawFrame = (t: number, _act: number) => {
    const guardAge = guardTriggeredAt >= 0 ? Math.max(0, t - guardTriggeredAt) : -1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintFrame(ctx, t, cssW, cssH, guardAge);
  };

  const animate = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;

    if (isPlaying) {
      timelineTime += dt;
      if (timelineTime >= TOTAL_DURATION) {
        timelineTime -= TOTAL_DURATION;
        guardTriggeredAt = -10;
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
    setAct(act: TelegraphActIndex) {
      const clamped = Math.max(
        0,
        Math.min(ACT_START_TIMES.length - 1, Math.floor(act))
      ) as TelegraphActIndex;
      timelineTime = ACT_START_TIMES[clamped] + 0.05;
      lastAct = clamped;
      guardTriggeredAt = -10;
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
      guardTriggeredAt = -10;
      drawFrame(0, 0);
      callbacks.onActChange(0);
    },
    triggerGlueGuard() {
      timelineTime = 29.65;
      isPlaying = true;
      lastAct = 2;
      guardTriggeredAt = timelineTime;
      drawFrame(timelineTime, 2);
      callbacks.onActChange(2);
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
  TRIGGER_AT: -1,
  captionAt: captionForTime,
  renderFrame: (ctx: CanvasRenderingContext2D, t: number, w: number, h: number, triggerAge = -1) =>
    paintFrame(ctx, t, w, h, triggerAge),
  createScene: (canvas: HTMLCanvasElement, cb: TelegraphSceneCallbacks) => {
    const c = createTelegraphScene(canvas, cb);
    return c && { ...c, trigger: () => undefined };
  },
};
export const { STAGE, SCRIPT, TRIGGER_AT, captionAt, renderFrame, createScene } = film;
