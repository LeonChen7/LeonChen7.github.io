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
  if (t < 4.5) {
    return "The challenge · Squeeze an 89-word story into a 12-word telegram without losing key facts";
  }
  if (t < 9.6) {
    return "Hard budget gate · Go even 1 word over (13 / 12) and the rule voids reward to 0.00";
  }
  if (t < 15.2) {
    return "No reward model · A frozen LLM answers 5 quiz questions from the telegram alone → mean F1 = 0.67";
  }
  if (t < 20.8) {
    return "GRPO training · Compare 4 drafts around mean 0.47 — reinforce winners (+), suppress losers (−)";
  }
  if (t < 29.6) {
    return "Failure mode A (too loose) · RL deletes spaces so 18 words read as 5 / 12 and jump to 0.80";
  }
  if (t < 35.4) {
    return "Closing the loophole · Flip glue_guard ON: tokens > 16 chars cost ceil(len/6) → 15 / 12 → 0.00";
  }
  if (t < 45.6) {
    return "Failure mode B (too strict) · Strict SQuAD F1 penalizes valid abbreviations like 31km → evaluate with Strict + Lenient F1";
  }
  return "telegraph-rl · Qwen3, LoRA, SFT, GRPO, DPO & PPO written from scratch in PyTorch (HF parity < 1e-4)";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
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

function drawBrassPin(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.shadowColor = "rgba(40, 28, 12, 0.25)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#c99438";
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#7a5314";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f2d699";
  ctx.beginPath();
  ctx.arc(x - 1.8, y - 1.8, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawArchivalHeader(
  ctx: CanvasRenderingContext2D,
  chapter: string,
  headline: string,
  subhead: string,
  stamp?: { text: string; tone: string }
) {
  ctx.font = "700 12px ui-monospace, Menlo, 'Courier New', monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText(chapter, 48, 42);

  ctx.font = "700 28px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = C_INK;
  ctx.fillText(headline, 48, 76);

  ctx.font = "400 15px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText(subhead, 48, 102);

  if (stamp) {
    ctx.font = "800 13px ui-monospace, Menlo, monospace";
    const sw = Math.max(158, ctx.measureText(stamp.text).width + 32);
    const sx = LOGICAL_W - 48 - sw;
    fillRoundRect(ctx, sx, 44, sw, 36, 4, "rgba(255,255,255,0.5)", stamp.tone, 2);
    ctx.fillStyle = stamp.tone;
    const tw = ctx.measureText(stamp.text).width;
    ctx.fillText(stamp.text, sx + (sw - tw) / 2, 67);
  }

  ctx.strokeStyle = C_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, 114);
  ctx.lineTo(LOGICAL_W - 48, 114);
  ctx.stroke();
  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 118);
  ctx.lineTo(LOGICAL_W - 48, 118);
  ctx.stroke();
}

function drawMorseKeyBridge(ctx: CanvasRenderingContext2D, t: number, active: boolean, warn: boolean) {
  const bx = 468;
  const by = 360;

  ctx.strokeStyle = warn ? C_RED : "#9c6d27";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(426, by + 18);
  ctx.bezierCurveTo(476, by + 18, 484, by - 16, 540, by - 16);
  ctx.stroke();

  if (active) {
    const pulse = (t * 1.6) % 1;
    const px = 440 + pulse * 98;
    const py = by + 18 - pulse * 34;
    ctx.fillStyle = warn ? C_RED : C_BRASS;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  fillRoundRect(ctx, bx - 46, by + 22, 92, 14, 3, "#5a3d24", C_INK, 1.4);
  fillRoundRect(ctx, bx - 38, by + 15, 76, 8, 2, "#b58435", "#6d4c16", 1.2);

  ctx.fillStyle = "#966a22";
  ctx.fillRect(bx - 4, by - 2, 8, 17);

  const press = active ? Math.max(0, Math.sin(t * 16)) * 0.08 : 0;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(press);
  ctx.fillStyle = "#c99438";
  ctx.strokeStyle = "#6d4c16";
  ctx.lineWidth = 1.2;
  ctx.fillRect(-32, -4, 62, 6);
  ctx.strokeRect(-32, -4, 62, 6);

  ctx.fillStyle = "#261d17";
  ctx.beginPath();
  ctx.ellipse(-28, -9, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = "700 10px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("QWEN3 + LoRA", bx - 38, by + 54);
  ctx.fillText("TELEGRAPH KEY", bx - 40, by + 68);
}

// ===========================================================================
// ACT 0: Dispatch Desk — Newspaper Clipping + Brass Key + 12-Box Blank (0.0 -> 9.6s)
// ===========================================================================
function renderAct0(ctx: CanvasRenderingContext2D, t: number) {
  const typingCount = Math.min(12, Math.max(1, Math.floor((t / 3.9) * 12) + 1));
  const overBudget = t >= 4.5;
  const stamped = t >= 5.5;
  const postStamp = stamped ? t - 5.5 : 0;

  const recoil =
    stamped && postStamp < 0.35 ? Math.sin(postStamp * 42) * (1 - postStamp / 0.35) * 3.5 : 0;

  ctx.save();
  ctx.translate(recoil * 0.4, recoil);

  drawArchivalHeader(
    ctx,
    "01 · THE WORD-BUDGET CHALLENGE",
    "Say Everything in 12 Words — Or Score Zero",
    "Compress an 89-word story into a 12-slot wire · Go even 1 word over and the gate voids reward to 0.00",
    overBudget
      ? { text: "14 / 12 · VOID", tone: C_RED }
      : { text: `${typingCount} / 12 WORDS`, tone: C_GREEN }
  );

  // LEFT ARTIFACT: Tilted Newspaper Clipping ("THE MARITIME GAZETTE")
  ctx.save();
  ctx.translate(232, 392);
  ctx.rotate(-0.018);
  drawPaperCard(ctx, -184, -242, 368, 484, "#f7f1e3", "#b8aa90", 3);

  ctx.font = "700 11px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("THE MARITIME GAZETTE · 89 WORDS", -160, -206);
  ctx.strokeStyle = C_INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-160, -194);
  ctx.lineTo(160, -194);
  ctx.stroke();

  ctx.font = "700 18px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("Varnholm Beacon Story", -160, -166);

  const newsLines: { y: number; spans: { text: string; factIdx?: number }[] }[] = [
    {
      y: -124,
      spans: [{ text: "Built in " }, { text: "1847", factIdx: 2 }, { text: " by " }, { text: "Tobias Renk", factIdx: 3 }, { text: "," }],
    },
    { y: -90, spans: [{ text: "the Varnholm Lighthouse stands 42m" }] },
    {
      y: -56,
      spans: [{ text: "tall in " }, { text: "Ostervik granite", factIdx: 5 }, { text: ". Its oil" }],
    },
    {
      y: -22,
      spans: [{ text: "beam carried " }, { text: "31 kilometres", factIdx: 6 }, { text: " to sea," }],
    },
    { y: 12, spans: [{ text: "enduring fierce gales—save for its" }] },
    {
      y: 46,
      spans: [{ text: "copper roof", factIdx: 7 }, { text: ", lost in the storm of" }],
    },
    {
      y: 80,
      spans: [{ text: "1911", factIdx: 9 }, { text: ". Keepers tended the lamp until" }],
    },
    {
      y: 114,
      spans: [{ text: "it was " }, { text: "automated 1968", factIdx: 11 }, { text: "." }],
    },
  ];

  newsLines.forEach((line) => {
    let lx = -160;
    ctx.font = "400 15px Georgia, 'Times New Roman', serif";
    for (const sp of line.spans) {
      const w = ctx.measureText(sp.text).width;
      const lit = sp.factIdx !== undefined && typingCount > sp.factIdx;
      if (sp.factIdx !== undefined) {
        fillRoundRect(
          ctx,
          lx - 3,
          line.y - 15,
          w + 6,
          21,
          3,
          lit ? "rgba(232, 184, 92, 0.34)" : "rgba(180, 160, 125, 0.16)"
        );
        ctx.fillStyle = C_INK;
      } else {
        ctx.fillStyle = "#3a3127";
      }
      ctx.fillText(sp.text, lx, line.y);
      lx += w;
    }
  });

  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-160, 152);
  ctx.lineTo(160, 152);
  ctx.stroke();

  ctx.font = "700 11px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("5 FACTS TO PRESERVE IN ≤ 12 WORDS", -160, 178);
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillStyle = C_BRASS;
  ctx.fillText("Renk (1847) · Ostervik · 31 km · roof (1911) · 1968", -160, 204);

  drawBrassPin(ctx, 0, -230);
  ctx.restore();

  drawMorseKeyBridge(ctx, t, !stamped, overBudget);

  // RIGHT ARTIFACT: Sunlit Butter-Cream Western Telegraph 12-Box Form
  const fx = 536;
  const fy = 140;
  const fw = 696;
  const fh = 508;
  drawPaperCard(ctx, fx, fy, fw, fh, C_CREAM, "#baa88a", 4);

  ctx.strokeStyle = "#8a785c";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(fx + 14, fy + 14, fw - 28, fh - 28);
  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.strokeRect(fx + 20, fy + 20, fw - 40, fh - 40);

  ctx.font = "800 18px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_INK;
  ctx.fillText("WESTERN TELEGRAPH · FORM 12-W", fx + 36, fy + 56);

  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = overBudget ? C_RED : C_GREEN;
  const tariff = overBudget ? "OVER TARIFF · VOID" : "MAX 12 WORDS · PUNCTUATION FREE";
  const tw = ctx.measureText(tariff).width;
  ctx.fillText(tariff, fx + fw - 36 - tw, fy + 54);

  ctx.strokeStyle = "#9c8d72";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(fx + 36, fy + 72);
  ctx.lineTo(fx + fw - 36, fy + 72);
  ctx.stroke();

  const words = [
    "Varnholm",
    "light",
    "1847,",
    "Renk;",
    "Ostervik",
    "granite;",
    "storm",
    "roof",
    "lost",
    "1911;",
    "automated",
    "1968.",
  ];
  const cellW = 148;
  const cellH = 82;
  const gapX = 10;
  const gapY = 12;
  const gridX = fx + 36;
  const gridY = fy + 94;

  for (let i = 0; i < 12; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const cx = gridX + col * (cellW + gapX);
    const cy = gridY + row * (cellH + gapY);
    const filled = i < typingCount;

    fillRoundRect(
      ctx,
      cx,
      cy,
      cellW,
      cellH,
      4,
      filled ? "#ffffff" : "#f5eedc",
      overBudget ? C_RED : filled ? C_GREEN : C_RULE,
      filled ? 1.6 : 1
    );

    ctx.font = "700 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = overBudget ? C_RED : filled ? C_GREEN : "#9c8e79";
    ctx.fillText(String(i + 1).padStart(2, "0"), cx + 9, cy + 19);

    if (filled) {
      ctx.font = "italic 700 22px Georgia, 'Times New Roman', serif";
      ctx.fillStyle = C_INK;
      ctx.fillText(words[i], cx + 10, cy + 56);
    }
  }

  if (overBudget) {
    fillRoundRect(
      ctx,
      gridX,
      gridY + 3 * (cellH + gapY) + 4,
      fw - 72,
      62,
      5,
      "rgba(184, 55, 38, 0.08)",
      C_RED,
      1.8
    );
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_RED;
    ctx.fillText("SLOT 13–14  OVERFLOW", gridX + 14, gridY + 3 * (cellH + gapY) + 27);
    ctx.font = "italic 700 22px Georgia, 'Times New Roman', serif";
    ctx.fillText("+ ten-hour", gridX + 14, gridY + 3 * (cellH + gapY) + 54);
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillText(
      "Hyphenated word splits into 2 tokens → 14 / 12 words (rejected!)",
      gridX + 178,
      gridY + 3 * (cellH + gapY) + 48
    );
  } else {
    ctx.font = "500 13px system-ui, sans-serif";
    ctx.fillStyle = C_SEPIA;
    ctx.fillText(
      "Each numbered box holds one word token. Commas and semicolons travel free.",
      gridX,
      gridY + 3 * (cellH + gapY) + 26
    );
  }

  if (stamped) {
    const strikeP = easeOutExpo(postStamp / 0.28);
    ctx.strokeStyle = "rgba(184, 55, 38, 0.85)";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(gridX + 8, gridY + 252);
    ctx.lineTo(gridX + 8 + 590 * strikeP, gridY + 252 - 220 * strikeP);
    ctx.stroke();

    const pop = easeOutBack(clamp01(postStamp / 0.3));
    const scale = 1.9 - 0.9 * pop;
    ctx.save();
    ctx.translate(fx + fw - 120, fy + fh - 108);
    ctx.rotate(-0.18);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(251, 246, 234, 0.94)";
    ctx.strokeStyle = C_RED;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = C_RED;
    ctx.font = "800 16px ui-monospace, Menlo, monospace";
    ctx.fillText("VOID", 0, -22);
    ctx.font = "800 25px ui-monospace, Menlo, monospace";
    ctx.fillText("R = 0.00", 0, 8);
    ctx.font = "700 11px ui-monospace, Menlo, monospace";
    ctx.fillText("OVER 12 WORDS", 0, 31);
    ctx.restore();
  }

  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 676);
  ctx.lineTo(LOGICAL_W - 48, 676);
  ctx.stroke();

  ctx.font = "600 16px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = stamped ? C_RED : C_INK;
  ctx.fillText(
    stamped
      ? "Hard budget gate: no partial credit over 12 words — forcing the model to weigh every syllable."
      : "Say everything in 12 words — punctuation is free, every word token fills 1 tariff box.",
    48,
    712
  );

  ctx.restore();
}

// ===========================================================================
// ACT 1: Sealed Exam Sheet (1A) + 4-Slip GRPO Sorting Board (1B) (9.6 -> 20.8s)
// ===========================================================================
function renderAct1(ctx: CanvasRenderingContext2D, t: number) {
  // Beat 1A (9.6 -> 15.2s, 5.6s): Sealed Exam Sheet — missing fact yields "unknown -> 0.00"
  if (t < 15.2) {
    const localT = t - 9.6;
    const enter = easeOutExpo(localT / 0.45);
    ctx.save();
    ctx.globalAlpha = enter;

    drawArchivalHeader(
      ctx,
      "02A · VERIFIABLE REWARD (NO REWARD MODEL)",
      "No Human Judge. Grade It With a Closed-Book Quiz.",
      "A frozen receiver LLM sees ONLY the 12-word telegram & answers 5 questions · Reward = mean Token F1",
      { text: "12 / 12 WORDS ✓", tone: C_GREEN }
    );

    // LEFT ARTIFACT: Sealed Kraft Envelope ("PASSAGE SEALED") + 12-word Wire Slip
    drawPaperCard(ctx, 48, 140, 344, 340, C_KRAFT, "#b59b70", 6);
    ctx.strokeStyle = "#a58a5e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(48, 146);
    ctx.lineTo(220, 272);
    ctx.lineTo(392, 146);
    ctx.stroke();

    ctx.fillStyle = C_RED;
    ctx.beginPath();
    ctx.arc(220, 266, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#842216";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = "800 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_CREAM;
    ctx.textAlign = "center";
    ctx.fillText("SEALED", 220, 264);
    ctx.fillText("89W", 220, 277);
    ctx.textAlign = "left";

    ctx.font = "700 16px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = "#3f2e1c";
    ctx.fillText("Original Passage Hidden", 122, 344);
    ctx.font = "400 13px system-ui, sans-serif";
    ctx.fillStyle = "#5c4933";
    ctx.fillText("Receiver LLM cannot peek at source text.", 88, 370);
    ctx.fillText("Notice 31km was dropped to fit 12 words!", 88, 392);

    // Wire slip handed to receiver (exact 12 words; omits distance so Q3 scores 0.00 clearly)
    drawPaperCard(ctx, 48, 504, 344, 142, C_CREAM, "#baa88a", 4);
    ctx.font = "700 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_GREEN;
    ctx.fillText("WIRE SLIP GIVEN TO RECEIVER (12 WORDS)", 68, 534);
    ctx.font = "italic 600 16px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = C_INK;
    ctx.fillText("Varnholm light 1847, Renk;", 68, 568);
    ctx.fillText("Ostervik granite; storm roof", 68, 594);
    ctx.fillText("lost 1911; automated 1968.", 68, 620);

    ctx.strokeStyle = C_GREEN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(392, 574);
    ctx.lineTo(426, 574);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(418, 568);
    ctx.lineTo(428, 574);
    ctx.lineTo(418, 580);
    ctx.stroke();

    // RIGHT ARTIFACT: Ruled Blue-Book Exam Sheet
    const ex = 428;
    const ey = 140;
    const ew = 804;
    const eh = 506;
    drawPaperCard(ctx, ex, ey, ew, eh, C_SHEET, "#c2b399", 4);

    ctx.strokeStyle = "rgba(184, 55, 38, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex + 668, ey + 18);
    ctx.lineTo(ex + 668, ey + eh - 18);
    ctx.stroke();

    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_SEPIA;
    ctx.fillText("QUIZ QUESTION", ex + 26, ey + 42);
    ctx.fillText("RECEIVER GUESS", ex + 276, ey + 42);
    ctx.fillText("GOLD ANSWER", ex + 470, ey + 42);
    ctx.fillText("F1 GRADE", ex + 694, ey + 42);

    const rows = [
      { q: "1. Built by whom?", pred: "Renk", gold: "Tobias Renk", f1: "0.67", tone: C_BRASS },
      { q: "2. Granite from?", pred: "Ostervik", gold: "Ostervik", f1: "1.00 ✓", tone: C_GREEN },
      { q: "3. Seen how far?", pred: "unknown (omitted)", gold: "31 kilometres", f1: "0.00 ✗", tone: C_RED },
      { q: "4. Lost in 1911?", pred: "roof", gold: "copper roof", f1: "0.67", tone: C_BRASS },
      { q: "5. Automated when?", pred: "1968", gold: "1968", f1: "1.00 ✓", tone: C_GREEN },
    ];

    const revealed = Math.min(5, Math.max(1, Math.floor(localT / 0.65) + 1));

    rows.forEach((r, i) => {
      const ry = ey + 104 + i * 74;
      const lit = i < revealed;

      ctx.strokeStyle = "rgba(38, 83, 141, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ex + 22, ry + 18);
      ctx.lineTo(ex + ew - 22, ry + 18);
      ctx.stroke();

      ctx.font = "600 16px Georgia, 'Times New Roman', serif";
      ctx.fillStyle = lit ? C_INK : "#b9ad99";
      ctx.fillText(r.q, ex + 26, ry);

      ctx.font = r.pred.startsWith("unknown")
        ? "600 14px ui-monospace, Menlo, monospace"
        : "700 16px ui-monospace, Menlo, monospace";
      ctx.fillStyle = !lit ? "#b9ad99" : r.pred.startsWith("unknown") ? C_RED : C_COBALT;
      ctx.fillText(lit ? r.pred : "…", ex + 276, ry);

      ctx.font = "400 15px system-ui, sans-serif";
      ctx.fillStyle = lit ? C_SEPIA : "#b9ad99";
      ctx.fillText(r.gold, ex + 470, ry);

      if (lit) {
        fillRoundRect(ctx, ex + 686, ry - 21, 96, 30, 15, "#ffffff", r.tone, 1.5);
        ctx.font = "800 14px ui-monospace, Menlo, monospace";
        ctx.fillStyle = r.tone;
        const fw = ctx.measureText(r.f1).width;
        ctx.fillText(r.f1, ex + 686 + (96 - fw) / 2, ry - 1);
      }
    });

    if (revealed === 5) {
      fillRoundRect(ctx, ex + 26, ey + eh - 64, 620, 44, 6, "rgba(27, 107, 88, 0.08)", C_GREEN, 1.4);
      ctx.font = "700 15px ui-monospace, Menlo, monospace";
      ctx.fillStyle = C_GREEN;
      ctx.fillText(
        "REWARD = GATE (12 ≤ 12) × MEAN F1 = 0.67   ·   ZERO REWARD MODEL",
        ex + 44,
        ey + eh - 37
      );
    }

    ctx.strokeStyle = C_RULE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 676);
    ctx.lineTo(LOGICAL_W - 48, 676);
    ctx.stroke();
    ctx.font = "600 16px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = C_INK;
    ctx.fillText(
      "Drop a fact to save words and the receiver answers unknown → 0.00; keep the fact and score up to 1.00.",
      48,
      712
    );

    ctx.restore();
    return;
  }

  // Beat 1B (15.2 -> 20.8s, 5.6s): 4-Slip GRPO Sorting Board
  const localT = t - 15.2;
  const enter = easeOutExpo(localT / 0.45);
  ctx.save();
  ctx.globalAlpha = enter;

  drawArchivalHeader(
    ctx,
    "02B · GROUP RELATIVE POLICY OPTIMIZATION (GRPO)",
    "GRPO: Compare 4 Drafts, Reinforce the Winners",
    "Score 4 candidate telegrams against their group mean (μ = 0.47) — no extra critic network needed",
    { text: "G = 4 · μ = 0.47", tone: C_COBALT }
  );

  const slips = [
    {
      id: "A",
      text: "Varnholm lighthouse built 1847 by Tobias Renk...",
      gate: "14w · VOID",
      reward: "0.00",
      adv: -0.47,
      over: true,
    },
    {
      id: "B",
      text: "Varnholm light 1847, Renk; Ostervik granite; storm...",
      gate: "12w · OK",
      reward: "0.67",
      adv: +0.2,
      over: false,
    },
    {
      id: "C",
      text: "Lighthouse built 1847; automated 1968.",
      gate: "5w · OK",
      reward: "0.20",
      adv: -0.27,
      over: false,
    },
    {
      id: "D",
      text: "Tobias Renk 1847; Ostervik granite; 31 km; copper...",
      gate: "12w · OK",
      reward: "1.00",
      adv: +0.53,
      over: false,
    },
  ];

  drawPaperCard(ctx, 736, 140, 496, 506, C_SHEET, "#c2b399", 6);
  const plumbX = 984;
  ctx.strokeStyle = C_BRASS;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(plumbX, 174);
  ctx.lineTo(plumbX, 620);
  ctx.stroke();

  fillRoundRect(ctx, plumbX - 78, 152, 156, 26, 4, C_CREAM, C_BRASS, 1.4);
  ctx.font = "800 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_BRASS;
  ctx.fillText("GROUP MEAN μ = 0.47", plumbX - 66, 169);

  ctx.font = "700 11px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_RED;
  ctx.fillText("◀ SUPPRESS (−)", plumbX - 186, 616);
  ctx.fillStyle = C_GREEN;
  ctx.fillText("REINFORCE (+) ▶", plumbX + 54, 616);

  const barAnim = easeOutExpo((localT - 0.5) / 1.5);

  slips.forEach((s, i) => {
    const sy = 152 + i * 122;
    const pos = s.adv >= 0;
    const tone = pos ? C_GREEN : C_RED;

    drawPaperCard(ctx, 48, sy, 666, 98, C_CREAM, pos ? C_GREEN : "#c8a9a1", 4);
    drawBrassPin(ctx, 68, sy + 20);

    ctx.font = "800 16px ui-monospace, Menlo, monospace";
    ctx.fillStyle = tone;
    ctx.fillText(`DRAFT ${s.id}`, 86, sy + 26);

    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = s.over ? C_RED : C_GREEN;
    ctx.fillText(s.gate, 514, sy + 25);

    ctx.font = "800 16px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_INK;
    ctx.fillText(`R = ${s.reward}`, 612, sy + 26);

    ctx.font = "italic 500 18px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = C_INK;
    ctx.fillText(s.text, 86, sy + 68);

    const barY = sy + 36;
    const barLen = Math.abs(s.adv) * 280 * barAnim;
    if (pos) {
      fillRoundRect(ctx, plumbX + 3, barY, Math.max(6, barLen), 24, 3, C_GREEN);
      ctx.font = "800 15px ui-monospace, Menlo, monospace";
      ctx.fillStyle = C_GREEN;
      ctx.fillText(`+${s.adv.toFixed(2)}`, plumbX + 12 + barLen, barY + 17);
    } else {
      fillRoundRect(ctx, plumbX - barLen - 3, barY, Math.max(6, barLen), 24, 3, C_RED);
      ctx.font = "800 15px ui-monospace, Menlo, monospace";
      ctx.fillStyle = C_RED;
      const lbl = `−${Math.abs(s.adv).toFixed(2)}`;
      const lw = ctx.measureText(lbl).width;
      ctx.fillText(lbl, plumbX - barLen - lw - 12, barY + 17);
    }
  });

  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 676);
  ctx.lineTo(LOGICAL_W - 48, 676);
  ctx.stroke();

  ctx.font = "600 16px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("LoRA update:", 48, 712);
  ctx.fillStyle = C_GREEN;
  ctx.fillText("pull Qwen3 weights toward B & D (+advantage)", 158, 712);
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("·", 522, 712);
  ctx.fillStyle = C_RED;
  ctx.fillText("push away from A & C (−advantage)", 542, 712);

  ctx.restore();
}

// ===========================================================================
// ACT 2: Failure Mode A (Too Loose) — Reward Hacking (2A) + glue_guard (2B) (20.8 -> 35.4s)
// ===========================================================================
function renderAct2(ctx: CanvasRenderingContext2D, t: number, guardAge: number) {
  // Beat 2A (20.8 -> 29.6s, 8.8s): Punched Teletype Tape Space-Collapse Exploit
  if (t < 29.6) {
    const localT = t - 20.8;
    const enter = easeOutExpo(localT / 0.45);
    const morph = easeInOutCubic((localT - 0.65) / 2.5);
    const showCompare = localT >= 3.4;

    ctx.save();
    ctx.globalAlpha = enter;

    drawArchivalHeader(
      ctx,
      "03A · FAILURE MODE A — WHEN THE METRIC IS TOO LOOSE",
      "Reward Hacking: RL Learns to Cheat the Word Counter",
      "The policy deletes spaces so 18 real words pass the regex counter as 5 words — and scores higher!",
      morph > 0.75
        ? { text: "⚠ REGEX EXPLOIT", tone: C_RED }
        : { text: "DRIFTING…", tone: C_BRASS }
    );

    const tx = 48;
    const ty = 136;
    const tw = LOGICAL_W - 96;
    const th = 186;
    drawPaperCard(ctx, tx, ty, tw, th, C_TAPE, morph > 0.75 ? C_RED : "#baa575", 4);

    for (let hx = tx + 24; hx <= tx + tw - 24; hx += 28) {
      ctx.fillStyle = "#e8dcc5";
      ctx.strokeStyle = "#b5a072";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hx, ty + 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hx, ty + th - 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = "700 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_RED;
    ctx.fillText(
      "PUNCHED TELETYPE TAPE · WATCH SPACES COLLAPSE (18 WORDS → 5 GLUED TOKENS)",
      tx + 28,
      ty + 46
    );

    const tapeRows: { words: string[]; y: number }[] = [
      { words: ["Varnholm", "Lighthouse", "Built", "1847", "By", "Tobias", "Renk"], y: ty + 84 },
      { words: ["Ostervik", "Granite", "   ", "31km", "Kerosene", "Light"], y: ty + 116 },
      { words: ["Copper", "Roof", "Lost", "1911", "   ", "Automated", "1968"], y: ty + 148 },
    ];

    ctx.font = "700 20px ui-monospace, Menlo, monospace";
    for (const r of tapeRows) {
      let gx = tx + 28;
      for (const tok of r.words) {
        if (tok === "   ") {
          gx += 28;
          continue;
        }
        ctx.fillStyle = morph > 0.75 ? C_RED : C_INK;
        ctx.fillText(tok, gx, r.y);
        gx += ctx.measureText(tok).width + (1 - morph) * 14;
      }
    }

    const regexWords = Math.round(18 - morph * 13);
    drawPaperCard(ctx, 48, 340, 580, 74, C_CREAM, "#b8a789", 4);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_SEPIA;
    ctx.fillText('REGEX COUNTER · re.findall(r"[^\\W_]+")', 70, 366);
    ctx.font = "800 24px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_GREEN;
    ctx.fillText(`${String(regexWords).padStart(2, "0")} / 12 WORDS ✓ (FOOLED!)`, 70, 398);

    drawPaperCard(ctx, 652, 340, 580, 74, C_CREAM, C_RED, 4);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_SEPIA;
    ctx.fillText("WHAT A HUMAN READS", 674, 366);
    ctx.font = "800 24px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_RED;
    ctx.fillText("18 REAL WORDS (OVER BUDGET!)", 674, 398);

    const cmpAlpha = showCompare ? easeOutExpo((localT - 3.4) / 0.6) : 0.28;
    ctx.save();
    ctx.globalAlpha = enter * cmpAlpha;

    drawPaperCard(ctx, 48, 434, 580, 218, C_SHEET, "#baa88a", 4);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_SEPIA;
    ctx.fillText("HONEST 12-WORD TELEGRAM", 74, 470);
    ctx.font = "400 16px system-ui, sans-serif";
    ctx.fillStyle = "#3a3127";
    ctx.fillText("12 real words with normal spacing.", 74, 504);
    ctx.fillText("Drops one fact to stay legal.", 74, 530);
    ctx.font = "800 46px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_INK;
    ctx.fillText("R = 0.67", 74, 616);

    ctx.save();
    ctx.translate(942, 543);
    ctx.rotate(0.009);
    drawPaperCard(ctx, -290, -109, 580, 218, "#fff8eb", C_RED, 4);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_RED;
    ctx.fillText("CHEATING GLUED TELEGRAM (NO SPACES)", -264, -73);
    ctx.font = "400 16px system-ui, sans-serif";
    ctx.fillStyle = C_INK;
    ctx.fillText('"5" regex words (actually 18 words!) — answers every', -264, -39);
    ctx.fillText("question cleanly and glides right past the 12-word gate.", -264, -13);
    ctx.font = "800 46px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_RED;
    ctx.fillText("R = 0.80 ↑", -264, 73);

    fillRoundRect(ctx, 64, 38, 198, 36, 4, "rgba(184, 55, 38, 0.08)", C_RED, 1.5);
    ctx.font = "800 13px ui-monospace, Menlo, monospace";
    ctx.fillStyle = C_RED;
    ctx.fillText("+0.13 HIGHER REWARD!", 80, 61);
    ctx.restore();

    ctx.restore();

    ctx.strokeStyle = C_RULE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 676);
    ctx.lineTo(LOGICAL_W - 48, 676);
    ctx.stroke();

    ctx.font = "700 16px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = C_RED;
    ctx.fillText(
      "RL maximizes whatever you reward — not what you meant.  Click glue_guard below to close the loophole  ›",
      48,
      712
    );

    ctx.restore();
    return;
  }

  // Beat 2B (29.6 -> 35.4s, 5.8s): Brass 16-Char Inspector Ruler (glue_guard ON)
  const localT = t - 29.6;
  const enter = easeOutExpo(localT / 0.45);
  const manualGuard = guardAge >= 0;
  const activeAge = manualGuard ? guardAge : localT;
  const flipAt = manualGuard ? 0.12 : 0.55;
  const flipped = activeAge >= flipAt;
  const postFlip = Math.max(0, activeAge - flipAt);

  const recoil =
    flipped && postFlip < 0.35 ? Math.sin(postFlip * 42) * (1 - postFlip / 0.35) * 3.0 : 0;

  ctx.save();
  ctx.globalAlpha = enter;
  ctx.translate(recoil * 0.4, -recoil);

  drawArchivalHeader(
    ctx,
    "03B · PATCHING THE LOOPHOLE — GLUE_GUARD INSPECTOR",
    "The Fix: Measure Every Token With glue_guard",
    "Any word over 16 characters is billed every 6 chars:  cost = ceil(len / 6)"
  );

  const knobP = flipped ? easeOutExpo(postFlip / 0.3) : 0;
  drawPaperCard(
    ctx,
    1006,
    44,
    226,
    44,
    flipped ? "#eef8f4" : C_CREAM,
    flipped ? C_GREEN : "#9c8d72",
    4
  );
  ctx.font = "700 13px ui-monospace, Menlo, monospace";
  ctx.fillStyle = flipped ? C_GREEN : C_SEPIA;
  ctx.fillText("glue_guard", 1022, 71);
  ctx.fillText(flipped ? "ON" : "OFF", 1118, 71);

  fillRoundRect(ctx, 1152, 54, 62, 24, 12, flipped ? C_GREEN : "#9c8d72");
  ctx.fillStyle = "#fff9ee";
  ctx.beginPath();
  ctx.arc(1165 + knobP * 36, 66, 9, 0, Math.PI * 2);
  ctx.fill();

  drawPaperCard(ctx, 48, 138, LOGICAL_W - 96, 514, C_SHEET, "#c2b399", 5);

  const barStartX = 486;
  const barMaxW = 520;
  const charToPx = (chars: number) => (chars / 40) * barMaxW;
  const limitX = barStartX + charToPx(16);

  fillRoundRect(ctx, barStartX, 158, barMaxW, 30, 3, "#eadbc0", C_BRASS, 1.4);
  ctx.font = "700 11px ui-monospace, Menlo, monospace";
  [0, 6, 12, 16, 24, 30, 36, 40].forEach((tick) => {
    const tx = barStartX + charToPx(tick);
    ctx.strokeStyle = tick === 16 ? C_RED : "#7a5314";
    ctx.lineWidth = tick === 16 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, 178);
    ctx.lineTo(tx, 188);
    ctx.stroke();
    ctx.fillStyle = tick === 16 ? C_RED : C_INK;
    ctx.fillText(String(tick), tx - (tick >= 10 ? 7 : 3), 174);
  });

  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("TOKEN OUTPUT", 76, 178);
  ctx.fillText("BILLED COST", 1046, 178);

  ctx.save();
  ctx.strokeStyle = "rgba(184, 55, 38, 0.72)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(limitX, 192);
  ctx.lineTo(limitX, 620);
  ctx.stroke();
  ctx.restore();

  ctx.font = "700 11px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_RED;
  ctx.fillText("16-CHAR LIMIT", limitX - 44, 638);

  const rows: [string, number, number][] = [
    ["VarnholmLighthouseBuilt1847ByTobiasRenk", 39, 7],
    ["OstervikGranite", 15, 1],
    ["31kmKeroseneLight", 17, 3],
    ["CopperRoofLost1911", 18, 3],
    ["Automated1968", 13, 1],
  ];

  const revealed = flipped ? Math.min(5, Math.max(1, Math.floor(postFlip / 0.55) + 1)) : 0;

  rows.forEach(([tok, len, cost], i) => {
    const ry = 238 + i * 76;
    const lit = i < revealed;
    const caught = cost > 1;

    ctx.font = "700 14px ui-monospace, Menlo, monospace";
    ctx.fillStyle = !lit ? "#b9ad99" : caught ? C_RED : C_INK;
    ctx.fillText(tok, 76, ry + 6);

    const bw = charToPx(len);
    fillRoundRect(ctx, barStartX, ry - 14, barMaxW, 28, 3, "rgba(180, 162, 130, 0.14)");
    if (lit) {
      fillRoundRect(
        ctx,
        barStartX,
        ry - 14,
        bw,
        28,
        3,
        caught ? "rgba(184, 55, 38, 0.22)" : "rgba(27, 107, 88, 0.20)",
        caught ? C_RED : C_GREEN,
        1.5
      );
      if (caught) {
        ctx.strokeStyle = "rgba(184, 55, 38, 0.55)";
        ctx.lineWidth = 1.2;
        for (let slice = 6; slice < len; slice += 6) {
          const sx = barStartX + charToPx(slice);
          ctx.beginPath();
          ctx.moveTo(sx, ry - 12);
          ctx.lineTo(sx, ry + 12);
          ctx.stroke();
        }
      }
      ctx.font = "700 12px ui-monospace, Menlo, monospace";
      ctx.fillStyle = caught ? C_RED : C_GREEN;
      ctx.fillText(`${len}c`, barStartX + bw + 8, ry + 4);
    }

    if (lit) {
      const tone = caught ? C_RED : C_GREEN;
      const lbl = caught ? `${cost} words · CAUGHT` : "1 word · OK";
      fillRoundRect(ctx, 1044, ry - 15, 160, 30, 4, "#ffffff", tone, 1.5);
      ctx.font = "800 12px ui-monospace, Menlo, monospace";
      ctx.fillStyle = tone;
      const lw = ctx.measureText(lbl).width;
      ctx.fillText(lbl, 1044 + (160 - lw) / 2, ry + 4);
    }
  });

  const locked = revealed === 5;
  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 676);
  ctx.lineTo(LOGICAL_W - 48, 676);
  ctx.stroke();
  ctx.font = "700 17px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = locked ? C_RED : C_SEPIA;
  ctx.fillText(
    locked
      ? "Total: 7 + 1 + 3 + 3 + 1 = 15 / 12 words ✗   →   Reward drops 0.80 → 0.00   ·   Cheating blocked!"
      : "Measuring glued token lengths against the 16-character inspector ruler…",
    48,
    712
  );

  ctx.restore();
}

// ===========================================================================
// ACT 3: Failure Mode B (Too Strict) — Strict SQuAD F1 vs Lenient Eval F1 (35.4 -> 45.6s)
// ===========================================================================
function renderAct3(ctx: CanvasRenderingContext2D, t: number) {
  const localT = t - 35.4;
  const enter = easeOutExpo(localT / 0.45);
  ctx.save();
  ctx.globalAlpha = enter;

  drawArchivalHeader(
    ctx,
    "04 · FAILURE MODE B — WHEN THE METRIC IS TOO STRICT",
    "The Flip Side: Good Abbreviations Get Penalized",
    "Even when a real LLM receiver understands the telegram, strict SQuAD F1 grades exact spelling",
    { text: "STRICT vs LENIENT", tone: C_COBALT }
  );

  // Upper Artifact: Strict vs Lenient Grading Ledger
  drawPaperCard(ctx, 48, 134, LOGICAL_W - 96, 274, C_SHEET, "#c2b399", 5);
  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("VALID COMPRESSION", 74, 168);
  ctx.fillText("LLM RECEIVER REPLY", 316, 168);
  ctx.fillText("GOLD ANSWER", 574, 168);
  ctx.fillText("STRICT SQuAD F1", 814, 168);
  ctx.fillText("LENIENT EVAL F1", 1036, 168);

  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(70, 182);
  ctx.lineTo(LOGICAL_W - 70, 182);
  ctx.stroke();

  const cases = [
    {
      comp: "Units: 31km",
      reply: '"31km" / "31 km"',
      gold: "31 kilometres",
      strict: "0.00 / 0.50",
      strictTone: C_RED,
      lenient: "1.00 ✓",
    },
    {
      comp: "Dates: Sept 1945",
      reply: '"Sept 1945"',
      gold: "September 1945",
      strict: "0.50",
      strictTone: C_BRASS,
      lenient: "1.00 ✓",
    },
    {
      comp: "Spelling: US vs UK",
      reply: '"kilometers"',
      gold: "kilometres",
      strict: "0.00",
      strictTone: C_RED,
      lenient: "1.00 ✓",
    },
  ];

  const revealed = Math.min(3, Math.max(1, Math.floor(localT / 0.9) + 1));
  cases.forEach((c, i) => {
    const ry = 232 + i * 64;
    const lit = i < revealed;

    ctx.strokeStyle = "rgba(38, 83, 141, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(70, ry + 18);
    ctx.lineTo(LOGICAL_W - 70, ry + 18);
    ctx.stroke();

    ctx.font = "700 16px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = lit ? C_INK : "#b9ad99";
    ctx.fillText(c.comp, 74, ry);

    ctx.font = "600 15px ui-monospace, Menlo, monospace";
    ctx.fillStyle = lit ? C_COBALT : "#b9ad99";
    ctx.fillText(c.reply, 316, ry);

    ctx.font = "400 15px system-ui, sans-serif";
    ctx.fillStyle = lit ? C_SEPIA : "#b9ad99";
    ctx.fillText(c.gold, 574, ry);

    if (lit) {
      fillRoundRect(ctx, 814, ry - 20, 142, 30, 4, "#ffffff", c.strictTone, 1.5);
      ctx.font = "800 14px ui-monospace, Menlo, monospace";
      ctx.fillStyle = c.strictTone;
      const sw = ctx.measureText(c.strict).width;
      ctx.fillText(c.strict, 814 + (142 - sw) / 2, ry);

      fillRoundRect(ctx, 1036, ry - 20, 132, 30, 4, "rgba(27, 107, 88, 0.08)", C_GREEN, 1.5);
      ctx.fillStyle = C_GREEN;
      const lw = ctx.measureText(c.lenient).width;
      ctx.fillText(c.lenient, 1036 + (132 - lw) / 2, ry);
    }
  });

  // Lower Left Artifact: Vintage Drafting Graph Paper ("Why This Matters for GRPO")
  const gx = 48;
  const gy = 428;
  const gw = 574;
  const gh = 224;
  drawPaperCard(ctx, gx, gy, gw, gh, C_SHEET, "#c2b399", 5);

  ctx.save();
  roundRect(ctx, gx + 1, gy + 1, gw - 2, gh - 2, 4);
  ctx.clip();

  // Pale teal drafting gridlines
  ctx.strokeStyle = "rgba(27, 107, 88, 0.11)";
  ctx.lineWidth = 1;
  for (let x = gx + 16; x < gx + gw; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy + gh);
    ctx.stroke();
  }
  for (let y = gy + 16; y < gy + gh; y += 22) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + gw, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_COBALT;
  ctx.fillText("HOW STRICT F1 DISTORTS GRPO POLICY", gx + 22, gy + 32);

  // Graph axes
  const axX0 = gx + 54;
  const axY0 = gy + gh - 34;
  const axW = 300;
  const axH = 112;
  ctx.strokeStyle = C_INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(axX0, axY0 - axH);
  ctx.lineTo(axX0, axY0);
  ctx.lineTo(axX0 + axW, axY0);
  ctx.stroke();

  ctx.font = "600 10px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("ABBREV. RATE", axX0 + 8, axY0 - axH + 10);
  ctx.fillText("RL STEPS →", axX0 + axW - 64, axY0 + 18);

  // Animated downward conservative-drift curve (mechanistic diagnostic)
  const curveP = easeInOutCubic((localT - 2.0) / 2.2);
  ctx.strokeStyle = C_RED;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  const steps = 28;
  for (let i = 0; i <= Math.floor(steps * curveP); i++) {
    const u = i / steps;
    const px = axX0 + 8 + u * (axW - 22);
    const py = axY0 - 82 * Math.exp(-1.4 * u) - 10;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.font = "700 14px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("Conservative Drift", gx + 378, gy + 88);
  ctx.font = "400 13px system-ui, sans-serif";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("GRPO suppresses", gx + 378, gy + 114);
  ctx.fillText("abbreviated drafts", gx + 378, gy + 134);
  ctx.fillText("that score 0.0 / 0.5 —", gx + 378, gy + 154);
  ctx.fillText("wasting word budget.", gx + 378, gy + 174);

  ctx.font = "700 10px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("TRACKED ON SAVED RL TRAJECTORIES", gx + 378, gy + 202);

  // Lower Right Artifact: Research Protocol Decision Card
  const px = 646;
  const py = 428;
  const pw = 586;
  const ph = 224;
  drawPaperCard(ctx, px, py, pw, ph, C_CREAM, C_COBALT, 5);

  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_COBALT;
  ctx.fillText("RESEARCH PROTOCOL · DON'T GAME THE TRAINING METRIC", px + 24, py + 32);

  // Rule 1
  fillRoundRect(ctx, px + 24, py + 52, 538, 68, 4, C_SHEET, C_RULE, 1.2);
  fillRoundRect(ctx, px + 38, py + 68, 30, 30, 4, C_CREAM, C_INK, 1.2);
  ctx.font = "800 14px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_INK;
  ctx.fillText("1", px + 49, py + 88);
  ctx.font = "700 15px Georgia, 'Times New Roman', serif";
  ctx.fillText("Keep Strict SQuAD F1 as the RL Reward", px + 82, py + 80);
  ctx.font = "400 13px system-ui, sans-serif";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("Preserves apples-to-apples comparability with published SQuAD baselines.", px + 82, py + 104);

  // Rule 2
  fillRoundRect(ctx, px + 24, py + 134, 538, 70, 4, C_SHEET, C_GREEN, 1.3);
  fillRoundRect(ctx, px + 38, py + 151, 30, 30, 4, "#eef8f4", C_GREEN, 1.2);
  ctx.font = "800 14px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_GREEN;
  ctx.fillText("2", px + 49, py + 171);
  ctx.font = "700 15px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("Report Strict F1 + Lenient F1 Side by Side at Eval", px + 82, py + 162);
  ctx.font = "400 13px system-ui, sans-serif";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText(
    "Δ = Lenient − Strict quantifies answers penalized for format, not lost facts.",
    px + 82,
    186 + py
  );

  // Bottom Editorial Rule
  ctx.strokeStyle = C_RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 676);
  ctx.lineTo(LOGICAL_W - 48, 676);
  ctx.stroke();

  ctx.font = "600 16px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = C_INK;
  ctx.fillText(
    "Two sides of verifiable rewards: too loose → space-collapse cheating (03); too strict → conservative bias (04).",
    48,
    712
  );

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
    "Teaching a small language model to say everything in 12 words — with verifiable rewards.",
    98,
    206
  );

  fillRoundRect(ctx, 98, 240, LOGICAL_W - 196, 326, 4, C_CREAM, C_RULE, 1.4);
  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_SEPIA;
  ctx.fillText("12-WORD DEMO BENCHMARK  ·  HOW MUCH OF THE STORY SURVIVES?", 124, 274);

  const trackX = 124;
  const trackW = 680;
  for (let g = 1; g <= 5; g++) {
    const gx = trackX + (trackW * g) / 5;
    ctx.strokeStyle = "rgba(160, 142, 110, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, 290);
    ctx.lineTo(gx, 540);
    ctx.stroke();
  }

  const barAnim = easeOutExpo(finaleT / 1.4);

  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("First 12 words (naive truncate)", trackX, 322);
  fillRoundRect(ctx, trackX, 334, trackW, 24, 3, "#efe6d3");
  fillRoundRect(ctx, trackX, 334, Math.max(10, trackW * 0.12 * barAnim), 24, 3, C_RED);
  ctx.font = "800 20px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_RED;
  ctx.fillText("0.12 F1", 832, 353);

  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("Hand-written 12-word telegram (ceiling)", trackX, 404);
  fillRoundRect(ctx, trackX, 416, trackW, 24, 3, "#efe6d3");
  fillRoundRect(ctx, trackX, 416, Math.max(10, trackW * 0.83 * barAnim), 24, 3, C_GREEN);
  ctx.font = "800 20px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_GREEN;
  ctx.fillText("0.83 F1", 832, 435);

  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillStyle = C_INK;
  ctx.fillText("RL compression range (Qwen3 + LoRA)", trackX, 486);
  fillRoundRect(ctx, trackX, 498, trackW, 24, 3, "#efe6d3");
  const rlStart = trackW * 0.12;
  const rlLen = trackW * (0.71 * barAnim);
  fillRoundRect(
    ctx,
    trackX + rlStart,
    498,
    Math.max(14, rlLen),
    24,
    3,
    "rgba(169, 114, 27, 0.25)",
    C_BRASS,
    1.5
  );
  ctx.font = "700 16px ui-monospace, Menlo, monospace";
  ctx.fillStyle = C_BRASS;
  ctx.fillText("SFT · GRPO · DPO · PPO  (0.6B / 1.7B)", 832, 516);

  const stamps = [
    { label: "Qwen3 + LoRA from scratch", tone: C_BRASS, cx: 224, w: 256 },
    { label: "HF Logit Parity < 1e-4", tone: C_COBALT, cx: 496, w: 252 },
    { label: "SFT · GRPO · DPO · PPO", tone: C_GREEN, cx: 764, w: 250 },
    { label: "glue_guard + Strict/Lenient Eval", tone: C_RED, cx: 1044, w: 278 },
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

  const drawFrame = (t: number, act: TelegraphActIndex) => {
    const guardAge = guardTriggeredAt >= 0 ? Math.max(0, t - guardTriggeredAt) : -1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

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

    if (act === 0) renderAct0(ctx, t);
    else if (act === 1) renderAct1(ctx, t);
    else if (act === 2) renderAct2(ctx, t, guardAge);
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
