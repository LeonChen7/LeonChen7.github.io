export interface ReelzeroFrameState {
  act: number;
  progress: number;
  caption: string;
}

export interface ReelzeroSceneCallbacks {
  onActChange: (act: number) => void;
  onFrame: (frame: ReelzeroFrameState) => void;
}

export interface ReelzeroSceneController {
  setAct: (act: number) => void;
  setPlaying: (playing: boolean) => void;
  replay: () => void;
  triggerBurst: () => void;
  dispose: () => void;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 760;
const ACT_START_TIMES: [number, number, number, number, number] = [0, 6.4, 15.4, 27.2, 37.4];
const TOTAL_DURATION = 47.4;

function actFromTime(t: number): number {
  if (t < ACT_START_TIMES[1]) return 0;
  if (t < ACT_START_TIMES[2]) return 1;
  if (t < ACT_START_TIMES[3]) return 2;
  if (t < ACT_START_TIMES[4]) return 3;
  return 4;
}

function captionForTime(t: number): string {
  if (t < 3.6) {
    return "Short-video app built from scratch: vertical feed, creator profiles, social graph & live X-ray";
  }
  if (t < 6.4) {
    return "Flip X-ray mode ON — look inside the live backend as every tap travels through the system";
  }
  if (t < 15.4) {
    return "Instant Like (11.1 ms) · Saves to Redis memory first so users never wait for MySQL";
  }
  if (t < 21.6) {
    return "Behind the scenes · Kafka re-ranks Trending live; every 5 s one batch flushes Redis → MySQL";
  }
  if (t < 27.2) {
    return "Fan-out on write · One new post ripples into 1,284 followers' inbox ZSETs in 41.0 ms";
  }
  if (t < 32.6) {
    return "Traffic spike shield · 300 requests at once: Redis 100 req/s limiter blocks excess 429s live";
  }
  if (t < 37.4) {
    return "Fault isolation · Notifications trip their breaker; likes & feeds stay online";
  }
  if (t < 43.2) {
    return "Smart feed · 3-way recall + live multi-factor ranking + Kafka playback QoS feedback loop";
  }
  return "reelzero · Full-stack Go (go-zero) microservices & Next.js short-video platform with live X-ray";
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
  if (x <= 0) return 0; // the polynomial gives ~1e-16 at 0, which `> 0` checks read as "visible"
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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

function drawBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  code: string,
  tone: string,
  w = 40,
  h = 34
) {
  fillRoundRect(ctx, x, y, w, h, 9, "rgba(255,255,255,0.06)", tone, 1.5);
  ctx.font = "800 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = tone;
  const tw = ctx.measureText(code).width;
  ctx.fillText(code, x + (w - tw) / 2, y + h / 2 + 5);
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clickProgress: number
) {
  if (clickProgress >= 0 && clickProgress <= 1) {
    const rad = 8 + easeOutExpo(clickProgress) * 28;
    const alpha = (1 - clickProgress) * 0.85;
    ctx.strokeStyle = `rgba(61, 217, 235, ${alpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  const pressScale = clickProgress >= 0 && clickProgress < 0.25 ? 0.84 : 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pressScale, pressScale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 17);
  ctx.lineTo(11, 26);
  ctx.lineTo(14.5, 24.5);
  ctx.lineTo(9.5, 15.5);
  ctx.lineTo(16.5, 15);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw <= 0 || vh <= 0) return;

  const srcRatio = vw / vh;
  const dstRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }

  ctx.drawImage(video, sx, sy, sw, sh, x, y, w, h);
}

/** Deterministic 0..1 noise per (index, channel), so every replay draws the same particles. */
function hash01(i: number, k: number): number {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** A phone playing the real demo video, with the app's like rail. Returns the heart's centre. */
function drawGuardPhone(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { glow: number; liked: boolean; likePop: number }
): [number, number] {
  if (opts.glow > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.3, x + w / 2, y + h / 2, h * 0.75);
    g.addColorStop(0, `rgba(61, 217, 235, ${0.16 * opts.glow})`);
    g.addColorStop(1, "rgba(61, 217, 235, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - h * 0.4, y - h * 0.3, w + h * 0.8, h * 1.6);
    ctx.restore();
  }
  fillRoundRect(ctx, x - 7, y - 7, w + 14, h + 14, 30, "#0d1017", "#2b3446", 2);
  ctx.save();
  roundRect(ctx, x, y, w, h, 24);
  ctx.clip();
  if (video && video.readyState >= 2 && video.videoWidth > 0) {
    drawVideoCover(ctx, video, x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "#1a2233");
    grad.addColorStop(1, "#06080c");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  const scrim = ctx.createLinearGradient(0, y + h - 130, 0, y + h);
  scrim.addColorStop(0, "rgba(0,0,0,0)");
  scrim.addColorStop(1, "rgba(0,0,0,0.85)");
  ctx.fillStyle = scrim;
  ctx.fillRect(x, y + h - 130, w, 130);
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("@mika", x + 16, y + h - 42);
  ctx.font = "400 13px system-ui, sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("Midnight studio", x + 16, y + h - 21);

  const hx = x + w - 30;
  const hy = y + h * 0.58;
  if (opts.liked && opts.likePop < 1) {
    ctx.strokeStyle = `rgba(255, 59, 92, ${(1 - opts.likePop) * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hx, hy, 20 + opts.likePop * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sc = opts.liked ? 1 + Math.sin(clamp01(opts.likePop * 2) * Math.PI) * 0.25 : 1;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(sc, sc);
  fillRoundRect(ctx, -19, -19, 38, 38, 19, "rgba(0,0,0,0.45)");
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillStyle = opts.liked ? "#ff3b5c" : "#f5f5f5";
  ctx.fillText("♥", -7.5, 7);
  ctx.restore();
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.fillStyle = "#f5f5f5";
  const cnt = opts.liked ? "1,401" : "1,400";
  ctx.fillText(cnt, hx - ctx.measureText(cnt).width / 2, hy + 36);
  ctx.restore();
  return [hx, hy];
}

function drawCenteredText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number) {
  ctx.fillText(text, cx - ctx.measureText(text).width / 2, y);
}

function cubicPoint(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number
): [number, number] {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

const FEED_SCENES = ["Recommended", "Following", "Trending", "Latest"] as const;

function layoutFeedTabs(ctx: CanvasRenderingContext2D, cardX: number, cardW: number) {
  ctx.font = "700 14px system-ui, -apple-system, sans-serif";
  const widths = FEED_SCENES.map((label) => ctx.measureText(label).width);
  const sumW = widths.reduce((sum, w) => sum + w, 0);
  const innerW = cardW - 8;
  const gap = Math.min(24, Math.max(12, (innerW - sumW) / (FEED_SCENES.length - 1)));
  const totalW = sumW + gap * (FEED_SCENES.length - 1);
  let cursorX = cardX + (cardW - totalW) / 2;
  return FEED_SCENES.map((label, i) => {
    const w = widths[i];
    const x = cursorX;
    cursorX += w + gap;
    return { label, x, w, cx: x + w / 2 };
  });
}

// ===========================================================================
// SHARED FULL-APP RENDERER (Acts 0 & 1A)
// ===========================================================================
function renderNextApp(
  ctx: CanvasRenderingContext2D,
  t: number,
  options: {
    xrayProgress: number;
    activeSceneIdx: number;
    liked: boolean;
    likePop: number;
    sheetTab: "trace" | "guards" | "pipelines";
    video: HTMLVideoElement | null;
    tabSwitchProgress: number;
  }
) {
  const { xrayProgress, activeSceneIdx, liked, likePop, sheetTab, video, tabSwitchProgress } =
    options;

  // App outer shell frame
  fillRoundRect(ctx, 18, 18, LOGICAL_W - 36, LOGICAL_H - 36, 18, "#000000", "#22262e", 1.5);

  ctx.save();
  roundRect(ctx, 19, 19, LOGICAL_W - 38, LOGICAL_H - 38, 17);
  ctx.clip();

  // Left SideNav (18 .. 246)
  ctx.fillStyle = "#000000";
  ctx.fillRect(18, 18, 228, LOGICAL_H - 36);
  ctx.strokeStyle = "#242428";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(246, 18);
  ctx.lineTo(246, LOGICAL_H - 18);
  ctx.stroke();

  ctx.font = "800 28px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("reelzero", 44, 72);

  const navItems = [
    { label: "Feed", active: true, badge: "" },
    { label: "Explore", active: false, badge: "" },
    { label: "Publish", active: false, badge: "" },
    { label: "Messages", active: false, badge: "3" },
    { label: "Profile", active: false, badge: "" },
  ];
  navItems.forEach((item, i) => {
    const ny = 134 + i * 54;
    if (item.active) {
      fillRoundRect(ctx, 32, ny - 28, 200, 42, 10, "#1c1c1e");
    }
    ctx.font = item.active
      ? "700 17px system-ui, -apple-system, sans-serif"
      : "500 17px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = item.active ? "#f5f5f5" : "#9ca3af";
    ctx.fillText(item.label, 52, ny);

    if (item.badge) {
      fillRoundRect(ctx, 192, ny - 16, 24, 20, 10, "#ff3b5c");
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(item.badge, 200, ny - 2);
    }
  });

  // Bottom X-ray switch
  ctx.strokeStyle = "#242428";
  ctx.beginPath();
  ctx.moveTo(34, 650);
  ctx.lineTo(230, 650);
  ctx.stroke();

  ctx.font = "700 16px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("X-ray mode", 40, 686);
  ctx.font = "500 13px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#9ca3af";
  ctx.fillText("Watch the backend live", 40, 708);

  const xrayOn = xrayProgress > 0.05;
  fillRoundRect(ctx, 174, 676, 48, 26, 13, xrayOn ? "#3dd9eb" : "#3a3a3c");
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(187 + xrayProgress * 22, 689, 10, 0, Math.PI * 2);
  ctx.fill();

  // Center Feed Area (shifts left when XraySheet opens)
  const sheetW = 446;
  const feedRight = LOGICAL_W - 24 - xrayProgress * (sheetW + 18);
  const feedCenterX = 246 + (feedRight - 246) / 2;

  // 9:16 Vertical Video Card geometry (shared so tabs align cleanly above card)
  const cardW = 336;
  const cardH = 598;
  const cardX = Math.round(feedCenterX - cardW / 2 - 30);
  const cardY = 98;

  const feedTabs = layoutFeedTabs(ctx, cardX, cardW);

  feedTabs.forEach((tab, idx) => {
    const isActive = idx === activeSceneIdx;
    ctx.font = isActive
      ? "700 14px system-ui, -apple-system, sans-serif"
      : "600 14px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = isActive ? "#f5f5f5" : "#9ca3af";
    ctx.fillText(tab.label, tab.x, 58);
    if (isActive) {
      const tw = ctx.measureText(tab.label).width;
      ctx.fillStyle = "#f5f5f5";
      ctx.fillRect(tab.x, 68, tw, 2.5);
    }
  });

  // 9:16 Vertical Video Card
  fillRoundRect(ctx, cardX, cardY, cardW, cardH, 18, "#101319", "#262a33", 1.5);

  ctx.save();
  roundRect(ctx, cardX + 2, cardY + 2, cardW - 4, cardH - 4, 16);
  ctx.clip();

  const swipeOffsetY = tabSwitchProgress > 0 && tabSwitchProgress < 1
    ? (1 - easeOutExpo(tabSwitchProgress)) * 34
    : 0;

  const hasVideoFrame = Boolean(
    video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0
  );

  if (hasVideoFrame && video) {
    ctx.fillStyle = "#050609";
    ctx.fillRect(cardX, cardY, cardW, cardH);
    drawVideoCover(ctx, video, cardX, cardY + swipeOffsetY, cardW, cardH);

    // Subtle top scrim for clean contrast
    const vTop = ctx.createLinearGradient(0, cardY, 0, cardY + 110);
    vTop.addColorStop(0, "rgba(0,0,0,0.28)");
    vTop.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = vTop;
    ctx.fillRect(cardX, cardY, cardW, 110);
  } else {
    // Graceful optical-rings fallback when local video file is absent or loading
    const grad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    grad.addColorStop(0, activeSceneIdx === 1 ? "#111b24" : "#121622");
    grad.addColorStop(0.55, "#090c12");
    grad.addColorStop(1, "#050609");
    ctx.fillStyle = grad;
    ctx.fillRect(cardX, cardY, cardW, cardH);

    const ringCx = cardX + cardW * 0.5;
    const ringCy = cardY + cardH * 0.42 + swipeOffsetY;
    for (let i = 0; i < 12; i++) {
      const r = 28 + i * 22 + Math.sin(t * 1.4 + i * 0.45) * 5;
      ctx.strokeStyle =
        i % 4 === 0 ? "rgba(61, 217, 235, 0.22)" : "rgba(245, 245, 245, 0.065)";
      ctx.lineWidth = i % 4 === 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const vFoot = ctx.createLinearGradient(0, cardY + cardH - 210, 0, cardY + cardH);
  vFoot.addColorStop(0, "rgba(0,0,0,0)");
  vFoot.addColorStop(1, "rgba(0,0,0,0.84)");
  ctx.fillStyle = vFoot;
  ctx.fillRect(cardX, cardY + cardH - 210, cardW, 210);

  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText(activeSceneIdx === 1 ? "claire" : "mika", cardX + 20, cardY + cardH - 92);
  ctx.font = "400 16px system-ui, sans-serif";
  ctx.fillStyle = "#d4d4d8";
  ctx.fillText("· 2h", cardX + (activeSceneIdx === 1 ? 74 : 68), cardY + cardH - 92);

  ctx.font = "500 15px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText(
    activeSceneIdx === 1 ? "Morning light over Lake Michigan" : "Midnight studio · live X-ray",
    cardX + 20,
    cardY + cardH - 64
  );
  ctx.font = "400 13px system-ui, sans-serif";
  ctx.fillStyle = "#a8a8a8";
  ctx.fillText(
    activeSceneIdx === 1 ? "♪ original sound · claire" : "♪ original sound · mika",
    cardX + 20,
    cardY + cardH - 36
  );

  // Playback scrub line (tracks real video duration when available)
  const playbackProgress =
    hasVideoFrame && video && Number.isFinite(video.duration) && video.duration > 0
      ? clamp01(video.currentTime / video.duration)
      : (t % 10) / 10;
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(cardX, cardY + cardH - 4, cardW, 4);
  ctx.fillStyle = "#f5f5f5";
  ctx.fillRect(cardX, cardY + cardH - 4, cardW * playbackProgress, 4);
  ctx.restore();

  // Action Rail beside Video Card
  const railX = cardX + cardW + 38;
  const heartY = cardY + 388;

  // Avatar
  ctx.fillStyle = "#1c1c1e";
  ctx.beginPath();
  ctx.arc(railX, cardY + 306, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f5f5f5";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = "700 16px ui-monospace, monospace";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText(activeSceneIdx === 1 ? "C" : "M", railX - 5, cardY + 312);

  // Like Pulse Ring
  if (liked && likePop > 0 && likePop < 1) {
    ctx.strokeStyle = `rgba(61, 217, 235, ${(1 - likePop) * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(railX, heartY, 24 + likePop * 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  const heartScale = liked ? 1 + Math.sin(clamp01(likePop * 2) * Math.PI) * 0.18 : 1;
  ctx.save();
  ctx.translate(railX, heartY);
  ctx.scale(heartScale, heartScale);
  fillRoundRect(
    ctx,
    -22,
    -22,
    44,
    44,
    22,
    "#1c1c1e",
    liked && xrayOn ? "#3dd9eb" : undefined,
    1.8
  );
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillStyle = liked ? "#ff3b5c" : "#f5f5f5";
  ctx.fillText("♥", -8, 7);
  ctx.restore();

  ctx.font = "700 13px ui-monospace, monospace";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText(liked ? "1,401" : "1,400", railX - 20, heartY + 38);

  if (liked && xrayOn) {
    const chipScale = easeOutBack(clamp01(likePop * 1.8));
    ctx.save();
    ctx.translate(railX, heartY + 56);
    ctx.scale(chipScale, chipScale);
    fillRoundRect(ctx, -28, -11, 56, 20, 6, "rgba(61,217,235,0.16)", "#3dd9eb", 1.2);
    ctx.font = "700 11px ui-monospace, monospace";
    ctx.fillStyle = "#3dd9eb";
    ctx.fillText("11.1ms", -21, 3);
    ctx.restore();
  }

  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillStyle = "#a8a8a8";
  ctx.fillText("💬", railX - 10, heartY + 102);
  ctx.font = "600 12px ui-monospace, monospace";
  ctx.fillText("32", railX - 8, heartY + 120);

  ctx.font = "700 18px system-ui, sans-serif";
  ctx.fillText("★", railX - 9, heartY + 160);
  ctx.font = "600 12px ui-monospace, monospace";
  ctx.fillText("428", railX - 12, heartY + 178);

  // Right X-Ray Sheet sliding in
  if (xrayProgress > 0.01) {
    const sx = Math.round(LOGICAL_W - 20 - xrayProgress * (sheetW + 16));
    const sy = 34;
    const sh = LOGICAL_H - 68;
    fillRoundRect(ctx, sx, sy, sheetW, sh, 20, "#121214", "#27272a", 1.5);

    ctx.font = "800 22px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("X-ray", sx + 24, sy + 44);
    ctx.font = "400 13px system-ui, sans-serif";
    ctx.fillStyle = "#a8a8a8";
    ctx.fillText("Watching your taps travel through reelzero", sx + 24, sy + 66);

    fillRoundRect(ctx, sx + sheetW - 94, sy + 24, 70, 26, 13, "#3dd9eb");
    ctx.font = "800 12px ui-monospace, monospace";
    ctx.fillStyle = "#000000";
    ctx.fillText("● LIVE", sx + sheetW - 82, sy + 41);

    // Tabs
    const bx = sx + 22;
    const bw = sheetW - 44;
    fillRoundRect(ctx, bx, sy + 84, bw, 38, 19, "#262628");
    const tabs: { id: "trace" | "guards" | "pipelines"; label: string }[] = [
      { id: "trace", label: "Trace" },
      { id: "guards", label: "Guards" },
      { id: "pipelines", label: "Pipelines" },
    ];
    const segW = (bw - 8) / 3;
    tabs.forEach((tb, idx) => {
      const tx = bx + 4 + idx * segW;
      const on = tb.id === sheetTab;
      if (on) fillRoundRect(ctx, tx, sy + 88, segW, 30, 15, "#f5f5f5");
      ctx.font = on ? "700 14px system-ui, sans-serif" : "600 14px system-ui, sans-serif";
      ctx.fillStyle = on ? "#000000" : "#a8a8a8";
      const tw = ctx.measureText(tb.label).width;
      ctx.fillText(tb.label, tx + (segW - tw) / 2, sy + 108);
    });

    if (!liked) {
      fillRoundRect(ctx, bx, sy + 144, bw, 118, 16, "#18181b");
      ctx.font = "400 14px system-ui, sans-serif";
      ctx.fillStyle = "#a8a8a8";
      ctx.fillText("Tap anything in the app: like a video, follow", bx + 20, sy + 186);
      ctx.fillText("someone, or switch feed tabs. Every request", bx + 20, sy + 208);
      ctx.fillText("appears here with its live OpenTelemetry trace.", bx + 20, sy + 230);
    } else {
      fillRoundRect(ctx, bx, sy + 142, bw, 84, 14, "#1c1c1e");
      fillRoundRect(ctx, bx + 14, sy + 163, 40, 40, 20, "rgba(61,217,235,0.16)");
      ctx.font = "800 16px ui-monospace, monospace";
      ctx.fillStyle = "#3dd9eb";
      ctx.fillText("♥", bx + 28, sy + 189);
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.fillStyle = "#f5f5f5";
      ctx.fillText("Like video", bx + 66, sy + 174);
      ctx.font = "500 13px ui-monospace, monospace";
      ctx.fillStyle = "#a8a8a8";
      ctx.fillText("11.1 ms response · 3 fast stops", bx + 66, sy + 196);
      ctx.fillStyle = "#737373";
      ctx.fillText("PUT /videos/v_01/like · 200 OK", bx + 66, sy + 215);

      const stops = [
        { code: "GW", who: "gateway", what: "check login & rate limit", ms: "0.6 ms", tone: "#3dd9eb" },
        { code: "IN", who: "interaction.rpc", what: "handle LikeVideo gRPC", ms: "4.8 ms", tone: "#3dd9eb" },
        { code: "RD", who: "redis", what: "atomic Lua memory write", ms: "1.9 ms", tone: "#a78bfa" },
      ];
      stops.forEach((s, i) => {
        const ry = sy + 258 + i * 68;
        fillRoundRect(ctx, bx, ry, bw, 56, 12, "#18181b");
        drawBadge(ctx, bx + 12, ry + 11, s.code, s.tone, 36, 32);
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.fillStyle = "#f5f5f5";
        ctx.fillText(s.who, bx + 58, ry + 24);
        ctx.font = "400 12px system-ui, sans-serif";
        ctx.fillStyle = "#a8a8a8";
        ctx.fillText(s.what, bx + 58, ry + 43);
        fillRoundRect(ctx, bx + bw - 74, ry + 15, 62, 24, 12, "#262628");
        ctx.font = "700 12px ui-monospace, monospace";
        ctx.fillStyle = "#f5f5f5";
        ctx.fillText(s.ms, bx + bw - 65, ry + 31);
      });
    }
  }

  ctx.restore();
}

// ===========================================================================
// ACT 0: Product First & Macro X-Ray Flip (0.0 -> 6.4s)
// ===========================================================================
function renderAct0(
  ctx: CanvasRenderingContext2D,
  t: number,
  video: HTMLVideoElement | null
) {
  ctx.save();

  // Smooth virtual 2D camera macro-zoom onto bottom-left X-ray switch (3.2 -> 6.1s)
  let zoom = 1;
  let focusX = LOGICAL_W / 2;
  let focusY = LOGICAL_H / 2;

  if (t >= 3.2 && t < 6.1) {
    const zIn = easeInOutCubic((t - 3.2) / 0.75);
    const zOut = t >= 4.65 ? easeInOutCubic((t - 4.65) / 1.05) : 0;
    const amt = zIn * (1 - zOut);
    zoom = 1 + amt * 0.9;
    focusX = lerp(LOGICAL_W / 2, 215, amt);
    focusY = lerp(LOGICAL_H / 2, 645, amt);
  }

  ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-focusX, -focusY);

  const activeSceneIdx = t >= 1.4 ? 1 : 0;
  const tabSwitchProgress = t >= 1.4 && t < 1.95 ? (t - 1.4) / 0.55 : 1;
  const xrayProgress = t >= 4.1 ? easeOutExpo((t - 4.1) / 0.85) : 0;

  renderNextApp(ctx, t, {
    xrayProgress,
    activeSceneIdx,
    liked: false,
    likePop: 0,
    sheetTab: "trace",
    video,
    tabSwitchProgress,
  });

  // Precision cursor choreography
  if (t >= 0.7 && t < 5.9) {
    const cardXAtRest = Math.round(751 - 336 / 2 - 30);
    const followingTabX = layoutFeedTabs(ctx, cardXAtRest, 336)[1].cx;
    let cx = 640;
    let cy = 360;
    let clickP = -1;

    if (t < 1.4) {
      const p = easeInOutCubic((t - 0.7) / 0.65);
      cx = lerp(740, followingTabX, p);
      cy = lerp(340, 56, p);
    } else if (t < 2.65) {
      cx = followingTabX;
      cy = 56;
      if (t < 1.8) clickP = (t - 1.4) / 0.4;
    } else if (t < 4.1) {
      const p = easeInOutCubic((t - 2.65) / 1.3);
      cx = lerp(followingTabX, 198, p);
      cy = lerp(56, 689, p);
    } else {
      cx = 198;
      cy = 689;
      if (t < 4.6) clickP = (t - 4.1) / 0.5;
    }

    drawCursor(ctx, cx, cy, clickP);
  }

  ctx.restore();
}

// ===========================================================================
// ACT 1: Trace — Instant Like in 11.1 ms (6.4 -> 15.4s)
// ===========================================================================
function renderAct1(
  ctx: CanvasRenderingContext2D,
  t: number,
  video: HTMLVideoElement | null
) {
  // Beat 1A (6.4 -> 8.45s): Click Like on the Live App
  if (t < 8.45) {
    const fadeOut = t > 8.05 ? 1 - (t - 8.05) / 0.4 : 1;
    ctx.save();
    ctx.globalAlpha = clamp01(fadeOut);

    const zIn = easeInOutCubic((t - 6.4) / 0.55);
    const zoom = 1 + zIn * 0.48;
    const fx = lerp(LOGICAL_W / 2, 675, zIn);
    const fy = lerp(LOGICAL_H / 2, 486, zIn);

    ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);

    const liked = t >= 7.1;
    const likePop = liked ? clamp01((t - 7.1) / 0.8) : 0;

    renderNextApp(ctx, t, {
      xrayProgress: 1,
      activeSceneIdx: 1,
      liked,
      likePop,
      sheetTab: "trace",
      video,
      tabSwitchProgress: 1,
    });

    const p = easeInOutCubic((t - 6.4) / 0.65);
    const cx = lerp(520, 695, p);
    const cy = lerp(410, 486, p);
    const clickP = t >= 7.1 && t < 7.6 ? (t - 7.1) / 0.5 : -1;
    drawCursor(ctx, cx, cy, clickP);
    ctx.restore();
    return;
  }

  // Beat 1B (8.45 -> 15.4s, 6.95s): the 11.1 ms like, replayed in slow motion
  const localT = t - 8.45;
  const enter = easeOutExpo(localT / 0.5);
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.font = "800 30px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("One like, replayed in slow motion", 60, 74);
  ctx.font = "500 17px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Tap to red heart in 11.1 ms. The database is not on the path.", 60, 104);

  // trace time (ms) <-> scene time: 11.1 ms is played over 3.6 s
  const T0 = 0.6;
  const SPAN = 3.6;
  const ms = clamp01((localT - T0) / SPAN) * 11.1;
  const PH = { x: 70, y: 160, w: 236, h: 420 };
  const heart: [number, number] = [PH.x + PH.w - 30, PH.y + PH.h * 0.58];
  const LINE_Y = heart[1];
  const ST = [
    { x: 520, code: "GW", name: "Gateway", sub: "login & rate limit", took: "0.6 ms", tone: "#3dd9eb", at: 0.8 },
    { x: 790, code: "IN", name: "Like service", sub: "interaction.rpc", took: "4.8 ms", tone: "#3dd9eb", at: 2.2 },
    { x: 1070, code: "RD", name: "Redis", sub: "atomic +1 in memory", took: "1.9 ms", tone: "#a78bfa", at: 3.8 },
  ];
  // where the request is, keyed by trace ms: out to Redis and back the same way
  const KEYS: [number, number][] = [
    [0, heart[0]], [0.8, ST[0].x], [1.4, ST[0].x], [2.2, ST[1].x], [3.0, ST[1].x], [3.8, ST[2].x],
    [5.7, ST[2].x], [6.5, ST[1].x], [8.0, ST[1].x], [8.8, ST[0].x], [9.4, ST[0].x], [11.1, heart[0]],
  ];
  const xAt = (m: number) => {
    for (let k = 1; k < KEYS.length; k++) {
      if (m <= KEYS[k][0]) {
        const [m0, x0] = KEYS[k - 1];
        const [m1, x1] = KEYS[k];
        return lerp(x0, x1, easeInOutCubic((m - m0) / Math.max(1e-6, m1 - m0)));
      }
    }
    return heart[0];
  };
  const running = localT >= T0 && ms < 11.1;
  const arrived = ms >= 11.1;

  // the rail
  ctx.strokeStyle = "#1f2735";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(heart[0] + 22, LINE_Y);
  ctx.lineTo(ST[2].x, LINE_Y);
  ctx.stroke();

  // MySQL sits off the path, dim: likes are saved there later, in a batch
  const DB = { x: ST[1].x, y: 610 };
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = "#2a3242";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ST[1].x, LINE_Y + 62);
  ctx.lineTo(DB.x, DB.y - 46);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#3a4456";
  ctx.lineWidth = 2;
  ctx.fillStyle = "#0b0e14";
  ctx.beginPath();
  ctx.arc(DB.x, DB.y, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = "800 17px ui-monospace, monospace";
  ctx.fillStyle = "#4b5568";
  drawCenteredText(ctx, "DB", DB.x, DB.y + 6);
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillStyle = "#64748b";
  ctx.fillText("MySQL", DB.x + 58, DB.y - 4);
  ctx.font = "500 14px system-ui, sans-serif";
  ctx.fillText("not on the path · saved later in a batch", DB.x + 58, DB.y + 18);

  // stations
  ST.forEach((s) => {
    const reached = ms >= s.at;
    const inside = running && Math.abs(xAt(ms) - s.x) < 4;
    if (inside) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(s.x, LINE_Y, 20, s.x, LINE_Y, 120);
      g.addColorStop(0, s.tone === "#a78bfa" ? "rgba(167, 139, 250, 0.35)" : "rgba(61, 217, 235, 0.3)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(s.x - 130, LINE_Y - 130, 260, 260);
      ctx.restore();
    }
    ctx.fillStyle = reached ? "#131922" : "#0d1017";
    ctx.strokeStyle = reached ? s.tone : "#273042";
    ctx.lineWidth = reached ? 3 : 2;
    ctx.beginPath();
    ctx.arc(s.x, LINE_Y, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = "800 22px ui-monospace, monospace";
    ctx.fillStyle = reached ? s.tone : "#4b5568";
    drawCenteredText(ctx, s.code, s.x, LINE_Y + 8);
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillStyle = reached ? "#f5f5f5" : "#64748b";
    drawCenteredText(ctx, s.name, s.x, LINE_Y + 92);
    ctx.font = "500 14px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    drawCenteredText(ctx, s.sub, s.x, LINE_Y + 114);
    if (reached) {
      ctx.font = "800 16px ui-monospace, monospace";
      ctx.fillStyle = s.tone;
      drawCenteredText(ctx, s.took, s.x, LINE_Y - 76);
    }
  });

  // Redis: the like count flips the moment the request gets there
  const flip = clamp01((ms - 3.9) / 0.5);
  ctx.font = "800 34px ui-monospace, Menlo, monospace";
  const rdY = LINE_Y - 150;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ST[2].x - 90, rdY - 36, 180, 48);
  ctx.clip();
  ctx.fillStyle = "#94a3b8";
  drawCenteredText(ctx, "1,400", ST[2].x, rdY - flip * 44);
  ctx.fillStyle = "#c4b5fd";
  drawCenteredText(ctx, "1,401", ST[2].x, rdY + 44 - flip * 44);
  ctx.restore();
  ctx.font = "600 13px ui-monospace, monospace";
  ctx.fillStyle = "#64748b";
  drawCenteredText(ctx, "likes", ST[2].x, rdY + 30);

  // the request: a comet with a short trail
  if (running) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let k = 10; k >= 1; k--) {
      const a = xAt(Math.max(0, ms - k * 0.09));
      const b = xAt(Math.max(0, ms - (k - 1) * 0.09));
      ctx.strokeStyle = `rgba(61, 217, 235, ${0.5 * (1 - k / 10)})`;
      ctx.lineWidth = 7 * (1 - k / 12);
      ctx.beginPath();
      ctx.moveTo(a, LINE_Y);
      ctx.lineTo(b, LINE_Y);
      ctx.stroke();
    }
    const x = xAt(ms);
    const g = ctx.createRadialGradient(x, LINE_Y, 0, x, LINE_Y, 26);
    g.addColorStop(0, "rgba(220, 250, 255, 1)");
    g.addColorStop(0.35, "rgba(61, 217, 235, 0.7)");
    g.addColorStop(1, "rgba(61, 217, 235, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, LINE_Y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // the phone: the heart turns red when the reply arrives
  drawGuardPhone(ctx, video, PH.x, PH.y, PH.w, PH.h, {
    glow: arrived ? 1 - clamp01((localT - T0 - SPAN) / 1.2) : 0,
    liked: arrived,
    likePop: clamp01((localT - T0 - SPAN) / 0.6),
  });

  // the stopwatch
  ctx.font = "800 52px ui-monospace, Menlo, monospace";
  ctx.fillStyle = arrived ? "#3dd9eb" : "#f5f5f5";
  const sw = `${ms.toFixed(1)} ms`;
  ctx.fillText(sw, LOGICAL_W - 60 - ctx.measureText(sw).width, 86);
  ctx.font = "500 14px system-ui, sans-serif";
  ctx.fillStyle = "#64748b";
  const swl = "played 320× slower";
  ctx.fillText(swl, LOGICAL_W - 60 - ctx.measureText(swl).width, 110);

  // teaser into act 3
  const teaserSlide = easeOutExpo((localT - 4.9) / 0.65);
  ctx.save();
  ctx.globalAlpha = enter * clamp01(teaserSlide);
  fillRoundRect(ctx, 44, 674, LOGICAL_W - 88, 52, 14, "rgba(255, 176, 32, 0.12)", "#ffb020", 1.5);
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillStyle = "#ffb020";
  ctx.fillText("The heart is already red. Next: the work that happens after the reply  ›", 72, 706);
  ctx.restore();

  ctx.restore();
}

// ===========================================================================
// ACT 2: Pipelines — Live Kafka Rank Climb, 5s Batch Ring & Radial Fan-Out (15.4 -> 27.2s)
// ===========================================================================
/** A small video-card thumbnail: the real video for the hero, a tinted gradient for the others. */
function drawThumb(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  tint: [string, string]
) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.clip();
  if (video && video.readyState >= 2 && video.videoWidth > 0) {
    drawVideoCover(ctx, video, x, y, w, h);
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, tint[0]);
    g.addColorStop(1, tint[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function renderAct2(ctx: CanvasRenderingContext2D, t: number, video: HTMLVideoElement | null) {
  // Beat 2A (15.4 -> 21.6s, 6.2s): Trending re-ranks from Kafka events, then the 5 s batch syncer
  if (t < 21.6) {
    const localT = t - 15.4;
    const enter = easeOutExpo(localT / 0.45);
    const SPLIT = 3.2;
    const partA = 1 - clamp01((localT - SPLIT + 0.25) / 0.35);
    const partB = clamp01((localT - SPLIT) / 0.35);

    // --- part A: Trending ---
    if (partA > 0) {
      ctx.save();
      ctx.globalAlpha = enter * partA;
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#f5f5f5";
      ctx.fillText("After the reply, Trending re-ranks", 60, 74);
      ctx.font = "500 17px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Kafka carries each like to video.rpc, which updates the Trending scores in Redis", 60, 104);

      // the Kafka pipe with like events flowing through it
      const PIPE_Y = 400;
      ctx.save();
      const pg = ctx.createLinearGradient(0, PIPE_Y - 26, 0, PIPE_Y + 26);
      pg.addColorStop(0, "#1d1910");
      pg.addColorStop(0.5, "#2a2214");
      pg.addColorStop(1, "#15120b");
      fillRoundRect(ctx, 50, PIPE_Y - 26, 380, 52, 26, "#000", "#5c4517", 1.5);
      roundRect(ctx, 50, PIPE_Y - 26, 380, 52, 26);
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.restore();
      ctx.font = "700 15px ui-monospace, monospace";
      ctx.fillStyle = "#ffb020";
      ctx.fillText("Kafka · like-events", 60, PIPE_Y - 44);
      ctx.font = "500 13px ui-monospace, monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("video.rpc consumes · +212 ms, async", 60, PIPE_Y + 56);

      const HERO_X = 520;
      const SLOT_Y = [170, 322, 474];
      const climb = easeInOutCubic(clamp01((localT - 1.25) / 1.1));
      let hits = 0;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 7; k++) {
        const start = 0.25 + k * 0.2;
        const u = (localT - start) / 0.75;
        if (u < 0 || u > 1.15) continue;
        if (u >= 1) {
          hits++;
          continue;
        }
        // through the pipe, then a short hop into the hero card wherever it is
        const heroY = lerp(SLOT_Y[2], SLOT_Y[0], climb) + 65;
        const px = u < 0.6 ? lerp(70, 430, u / 0.6) : lerp(430, HERO_X + 8, (u - 0.6) / 0.4);
        const py = u < 0.6 ? PIPE_Y : lerp(PIPE_Y, heroY, easeInOutCubic((u - 0.6) / 0.4));
        const g = ctx.createRadialGradient(px, py, 0, px, py, 22);
        g.addColorStop(0, "rgba(255, 210, 120, 0.95)");
        g.addColorStop(1, "rgba(255, 176, 32, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.fillStyle = "#1a1200";
        ctx.fillText("♥", px - 5.5, py + 5);
      }
      ctx.restore();
      for (let k = 0; k < 7; k++) if (localT - (0.25 + k * 0.2) >= 0.75) hits++;
      hits = Math.min(7, hits);

      const cards = [
        { title: "Lake light", by: "@claire", likes: 1398, from: 0, to: 1, tint: ["#2b4a6b", "#0f1a29"] as [string, string] },
        { title: "Night drive", by: "@sam", likes: 1390, from: 1, to: 2, tint: ["#4a2b5c", "#150d1f"] as [string, string] },
        { title: "Midnight studio", by: "@mika", likes: 1394, from: 2, to: 0, tint: ["#5c3a1a", "#1f140a"] as [string, string], hero: true },
      ];
      const order = [cards[0], cards[1], cards[2]];
      order.forEach((c) => {
        const y = lerp(SLOT_Y[c.from], SLOT_Y[c.to], climb);
        const hero = !!c.hero;
        const rank = hero ? (climb > 0.55 ? 1 : climb > 0.2 ? 2 : 3) : climb > 0.55 ? c.to + 1 : c.from + 1;
        const lit = hero && climb > 0.5;
        if (lit) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const g = ctx.createRadialGradient(HERO_X + 350, y + 65, 40, HERO_X + 350, y + 65, 380);
          g.addColorStop(0, "rgba(255, 176, 32, 0.16)");
          g.addColorStop(1, "rgba(255, 176, 32, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(HERO_X - 40, y - 120, 780, 370);
          ctx.restore();
        }
        fillRoundRect(ctx, HERO_X, y, 700, 130, 16, hero ? "#161b26" : "#10141c", lit ? "#ffb020" : "#232b3a", lit ? 2.5 : 1.5);
        ctx.font = "800 40px ui-monospace, Menlo, monospace";
        ctx.fillStyle = lit ? "#ffb020" : "#475569";
        ctx.fillText(`#${rank}`, HERO_X + 24, y + 80);
        drawThumb(ctx, hero ? video : null, HERO_X + 110, y + 14, 60, 102, c.tint);
        ctx.font = "700 22px system-ui, sans-serif";
        ctx.fillStyle = "#f5f5f5";
        ctx.fillText(c.title, HERO_X + 196, y + 56);
        ctx.font = "500 16px system-ui, sans-serif";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(c.by, HERO_X + 196, y + 84);
        const likes = c.likes + (hero ? hits : 0);
        ctx.font = "700 20px ui-monospace, monospace";
        ctx.fillStyle = hero ? "#ff3b5c" : "#94a3b8";
        const ls = `♥ ${likes.toLocaleString("en-US")}`;
        ctx.fillText(ls, HERO_X + 676 - ctx.measureText(ls).width, y + 72);
        if (lit) {
          fillRoundRect(ctx, HERO_X + 470, y + 50, 74, 30, 15, "rgba(255, 176, 32, 0.18)", "#ffb020", 1.2);
          ctx.font = "800 14px ui-monospace, monospace";
          ctx.fillStyle = "#ffb020";
          ctx.fillText("▲ +2", HERO_X + 486, y + 70);
        }
      });
      ctx.restore();
    }

    // --- part B: the 5 s batch syncer ---
    if (partB > 0) {
      const bT = localT - SPLIT;
      ctx.save();
      ctx.globalAlpha = enter * partB;
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#f5f5f5";
      ctx.fillText("Every 5 s, one batch write to MySQL", 60, 74);
      ctx.font = "500 17px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Like counts pile up in Redis; a syncer saves them all in a single query", 60, 104);

      const RING = { x: 640, y: 420, r: 96 };
      const COUNT_END = 1.7;
      const sync = clamp01(bT / COUNT_END);
      const flushT = bT - COUNT_END;
      const BUCKET = { x: 110, y: 250, w: 330, h: 340 };
      const DBX = { x: 990, y: 300, w: 200, h: 240 };

      // Redis bucket
      fillRoundRect(ctx, BUCKET.x, BUCKET.y, BUCKET.w, BUCKET.h, 22, "#120f1c", "#a78bfa", 2);
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.fillStyle = "#c4b5fd";
      ctx.fillText("Redis", BUCKET.x + 22, BUCKET.y + 36);
      ctx.font = "500 14px system-ui, sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("counts waiting to be saved", BUCKET.x + 22, BUCKET.y + 60);
      const chips = ["Midnight studio +7", "Lake light +3", "Night drive +2", "City rain +1"];
      chips.forEach((lbl, i) => {
        const drop = easeOutBack(clamp01((bT - i * 0.22) / 0.4));
        const fly = clamp01((flushT - i * 0.07) / 0.55);
        let cx = BUCKET.x + 22;
        let cy = BUCKET.y + BUCKET.h - 60 - i * 58 - (1 - drop) * 120;
        let alpha = drop;
        let sc = 1;
        if (fly > 0) {
          // the chip's centre rides a curve over the ring into the drum, shrinking as it goes
          const e = easeInOutCubic(fly);
          const p = cubicPoint([cx + 143, cy + 22], [RING.x - 100, RING.y - 160], [RING.x + 140, RING.y - 160], [DBX.x + DBX.w / 2, DBX.y + 60], e);
          sc = lerp(1, 0.3, e);
          cx = p[0] - 143 * sc;
          cy = p[1] - 22 * sc;
          alpha = 1 - clamp01((fly - 0.8) / 0.2);
        }
        if (alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha = enter * partB * alpha;
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        fillRoundRect(ctx, 0, 0, 286, 44, 10, "rgba(167, 139, 250, 0.18)", "#a78bfa", 1.4);
        ctx.font = "700 16px ui-monospace, monospace";
        ctx.fillStyle = "#ede9fe";
        ctx.fillText(lbl, 16, 28);
        ctx.restore();
      });

      // the countdown ring
      ctx.strokeStyle = "#1e2533";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(RING.x, RING.y, RING.r, 0, Math.PI * 2);
      ctx.stroke();
      const flushed = flushT >= 0;
      ctx.strokeStyle = flushed ? "#3ddc97" : "#a78bfa";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(RING.x, RING.y, RING.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sync);
      ctx.stroke();
      ctx.lineCap = "butt";
      if (flushed && flushT < 0.6) {
        const f = flushT / 0.6;
        ctx.strokeStyle = `rgba(61, 220, 151, ${0.7 * (1 - f)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(RING.x, RING.y, RING.r + f * 70, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = "800 44px ui-monospace, Menlo, monospace";
      ctx.fillStyle = flushed ? "#3ddc97" : "#f5f5f5";
      drawCenteredText(ctx, flushed ? "save" : `${((1 - sync) * 5).toFixed(1)} s`, RING.x, RING.y + 14);
      ctx.font = "600 14px ui-monospace, monospace";
      ctx.fillStyle = "#64748b";
      drawCenteredText(ctx, "syncer · every 5 s", RING.x, RING.y + RING.r + 40);

      // MySQL drum
      const filled = clamp01((flushT - 0.45) / 0.3);
      const dbCol = filled > 0 ? "#3ddc97" : "#3a4456";
      const ex = DBX.x + DBX.w / 2;
      const ry = 26;
      ctx.fillStyle = filled > 0 ? "#0f1c18" : "#0d1017";
      ctx.fillRect(DBX.x, DBX.y, DBX.w, DBX.h);
      ctx.beginPath();
      ctx.ellipse(ex, DBX.y + DBX.h, DBX.w / 2, ry, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = dbCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(DBX.x, DBX.y);
      ctx.lineTo(DBX.x, DBX.y + DBX.h);
      ctx.ellipse(ex, DBX.y + DBX.h, DBX.w / 2, ry, 0, Math.PI, 0, true);
      ctx.lineTo(DBX.x + DBX.w, DBX.y);
      ctx.stroke();
      for (let k = 1; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(ex, DBX.y + (DBX.h * k) / 3, DBX.w / 2, ry, 0, 0, Math.PI);
        ctx.stroke();
      }
      ctx.fillStyle = filled > 0 ? "#163126" : "#141a24";
      ctx.beginPath();
      ctx.ellipse(ex, DBX.y, DBX.w / 2, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (filled > 0 && filled < 1) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(ex, DBX.y + 80, 10, ex, DBX.y + 80, 220);
        g.addColorStop(0, `rgba(61, 220, 151, ${0.35 * (1 - filled)})`);
        g.addColorStop(1, "rgba(61, 220, 151, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(ex - 240, DBX.y - 140, 480, 480);
        ctx.restore();
      }
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.fillStyle = "#f5f5f5";
      drawCenteredText(ctx, "MySQL", ex, DBX.y + 130);
      if (filled > 0) {
        ctx.font = "700 15px ui-monospace, monospace";
        ctx.fillStyle = "#3ddc97";
        drawCenteredText(ctx, "1 query · 4 counts ✓", ex, DBX.y + DBX.h + 66);
      }
      ctx.restore();
    }
    return;
  }

  // Beat 2B (21.6 -> 27.2s, 5.6s): one post lands in 1,284 followers' feeds
  const localT = t - 21.6;
  const enter = easeOutExpo(localT / 0.45);
  ctx.save();
  ctx.globalAlpha = enter;

  const COLS = 60;
  const FOLLOWERS = 1284;
  const GRID = { x: 60, y: 150, w: 1160, h: 560 };
  const cw = GRID.w / COLS;
  const ROWS = Math.ceil(FOLLOWERS / COLS);
  const ch = GRID.h / ROWS;
  const CX = GRID.x + GRID.w / 2;
  const CY = GRID.y + GRID.h / 2;
  const maxD = Math.hypot(GRID.w / 2, GRID.h / 2);
  const WAVE0 = 0.7;
  const WAVE = 1.9;

  // which tiles have the new post yet: the wave runs out from the author
  const litPath = new Path2D();
  const darkPath = new Path2D();
  let lit = 0;
  for (let i = 0; i < FOLLOWERS; i++) {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    const x = GRID.x + c * cw + 1.5;
    const y = GRID.y + r * ch + 1.5;
    const d = Math.hypot(x + cw / 2 - CX, (y + ch / 2 - CY) * 1.6) / maxD;
    const at = WAVE0 + Math.min(1, d) * WAVE + hash01(i, 3) * 0.12;
    if (localT >= at) {
      litPath.rect(x, y, cw - 3, ch - 3);
      lit++;
    } else {
      darkPath.rect(x, y, cw - 3, ch - 3);
    }
  }
  ctx.fillStyle = "#121722";
  ctx.fill(darkPath);
  // lit tiles show the post itself: one video frame, seen through every follower's tile
  ctx.save();
  ctx.clip(litPath);
  if (video && video.readyState >= 2 && video.videoWidth > 0) {
    drawVideoCover(ctx, video, GRID.x, GRID.y, GRID.w, GRID.h);
    ctx.fillStyle = "rgba(5, 12, 18, 0.25)";
    ctx.fillRect(GRID.x, GRID.y, GRID.w, GRID.h);
  } else {
    ctx.fillStyle = "#1c5560";
    ctx.fillRect(GRID.x, GRID.y, GRID.w, GRID.h);
  }
  ctx.restore();

  // the wavefront
  const wf = (localT - WAVE0) / WAVE;
  if (wf > 0 && wf < 1.1) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = `rgba(61, 217, 235, ${0.6 * (1 - clamp01(wf))})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(CX, CY, wf * maxD, (wf * maxD) / 1.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // the author's new post at the centre
  const pop = easeOutBack(clamp01(localT / 0.5));
  const PW = 150;
  const PHH = 250;
  ctx.save();
  ctx.translate(CX, CY);
  ctx.scale(pop, pop);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(0, 0, 40, 0, 0, 230);
  glow.addColorStop(0, "rgba(61, 217, 235, 0.3)");
  glow.addColorStop(1, "rgba(61, 217, 235, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-240, -240, 480, 480);
  ctx.restore();
  fillRoundRect(ctx, -PW / 2 - 8, -PHH / 2 - 8, PW + 16, PHH + 16, 20, "#0b0e14", "#3dd9eb", 2.5);
  drawThumb(ctx, video, -PW / 2, -PHH / 2, PW, PHH, ["#1c5560", "#0b0e14"]);
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("@mika", -PW / 2 + 12, PHH / 2 - 36);
  ctx.font = "800 12px ui-monospace, monospace";
  ctx.fillStyle = "#3dd9eb";
  ctx.fillText("NEW POST", -PW / 2 + 12, PHH / 2 - 16);
  ctx.restore();

  // header over the wall
  const head = ctx.createLinearGradient(0, 0, 0, 170);
  head.addColorStop(0, "rgba(5, 6, 8, 1)");
  head.addColorStop(1, "rgba(5, 6, 8, 0)");
  ctx.fillStyle = head;
  ctx.fillRect(0, 0, LOGICAL_W, 170);
  ctx.font = "800 30px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("One post, every follower's feed", 60, 74);
  ctx.font = "500 17px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Publishing writes it into each follower's Redis feed, so Following opens instantly", 60, 104);
  ctx.font = "800 52px ui-monospace, Menlo, monospace";
  ctx.fillStyle = lit >= FOLLOWERS ? "#3dd9eb" : "#f5f5f5";
  const cnt = lit.toLocaleString("en-US");
  ctx.fillText(cnt, LOGICAL_W - 60 - ctx.measureText(cnt).width, 86);
  ctx.font = "500 14px system-ui, sans-serif";
  ctx.fillStyle = "#64748b";
  const sub = lit >= FOLLOWERS ? "followers reached in 41.0 ms" : "followers reached";
  ctx.fillText(sub, LOGICAL_W - 60 - ctx.measureText(sub).width, 110);

  ctx.restore();
}

// ===========================================================================
// ACT 3: Guards — 300-Req Burst Shield & Star-Topology Fault Isolation (27.2 -> 37.4s)
// ===========================================================================



function renderAct3(
  ctx: CanvasRenderingContext2D,
  t: number,
  burstAge: number,
  video: HTMLVideoElement | null
) {
  const PHONE = { x: 958, y: 150, w: 236, h: 420 };

  // Beat 3A (27.2 -> 32.6s, 5.4s): 300 requests hit a shield. 100 get through, 200 bounce off as 429s.
  if (t < 32.6) {
    const localT = t - 27.2;
    const enter = easeOutExpo(localT / 0.4);
    const manualBurst = burstAge >= 0;
    const activeAge = manualBurst ? burstAge : localT;
    const clickThreshold = manualBurst ? 0.12 : 0.65;
    const clicked = activeAge >= clickThreshold;
    const post = Math.max(0, activeAge - clickThreshold);

    // the shield: an arc bulging towards the incoming traffic
    const SH_Y0 = 170;
    const SH_Y1 = 690;
    const shieldX = (y: number) => 640 + ((y - 430) / 260) ** 2 * 46;

    // particles: when each is launched, its lane, its speed, and whether it fits under the limit
    const N = 300;
    let served = 0;
    let rejected = 0;
    let arrivedRecently = 0;
    let impactsRecently = 0;
    type Spark = { x: number; y: number; a: number; c: string; w: number; dx: number; dy: number };
    const streaks: Spark[] = [];
    const rings: { x: number; y: number; r: number; a: number }[] = [];
    if (clicked) {
      for (let i = 0; i < N; i++) {
        const launch = 0.05 + hash01(i, 1) * 1.35;
        const tp = post - launch;
        if (tp < 0) continue;
        const y0 = SH_Y0 + 20 + hash01(i, 2) * (SH_Y1 - SH_Y0 - 40);
        const speed = 760 + hash01(i, 3) * 300;
        const pass = i % 3 === 0; // exactly 100 of 300 fit under 100 req/s
        const sx = shieldX(y0);
        const th = (sx - 20) / speed;
        if (tp < th) {
          streaks.push({ x: 20 + speed * tp, y: y0, a: 0.85, c: "226, 232, 240", w: 2.4, dx: -30, dy: 0 });
          continue;
        }
        const dt = tp - th;
        if (pass) {
          const ty = PHONE.y + 70 + hash01(i, 5) * (PHONE.h - 140);
          const dur = ((PHONE.x - 14 - sx) / speed) * 1.15;
          const u = dt / dur;
          if (u < 1) {
            const e = u * u * (3 - 2 * u);
            const px = lerp(sx, PHONE.x - 14, u);
            const py = lerp(y0, ty, e);
            streaks.push({ x: px, y: py, a: 0.95, c: "61, 217, 235", w: 3, dx: -30, dy: -(ty - y0) * 0.06 });
          } else {
            served++;
            if (u < 1 + 0.25 / dur) arrivedRecently++;
          }
        } else {
          rejected++;
          if (dt < 0.25) impactsRecently++;
          if (dt < 0.32) rings.push({ x: sx, y: y0, r: 5 + dt * 90, a: (1 - dt / 0.32) * 0.75 });
          if (dt < 0.7) {
            const k = (1 - Math.exp(-4 * dt)) / 4;
            const vx = -speed * (0.3 + hash01(i, 4) * 0.25);
            const vy = (hash01(i, 6) - 0.5) * 620;
            streaks.push({ x: sx + vx * k, y: y0 + vy * k, a: 1 - dt / 0.7, c: "255, 77, 79", w: 2.6, dx: 16, dy: -vy * 0.03 });
          }
        }
      }
    }

    // everyday traffic, well under the limit: it always passes, before and after the spike
    const calm = clicked ? clamp01((post - 2.0) / 0.6) : 1;
    if (calm > 0) {
      for (let k = 0; k < 9; k++) {
        const period = 1.3 + hash01(k, 7) * 0.6;
        const tp = (localT + hash01(k, 8) * period) % period;
        const y0 = SH_Y0 + 40 + hash01(k, 11) * (SH_Y1 - SH_Y0 - 80);
        const speed = 620;
        const sx = shieldX(y0);
        const th = (sx - 20) / speed;
        if (tp < th) {
          streaks.push({ x: 20 + speed * tp, y: y0, a: 0.6 * calm, c: "226, 232, 240", w: 2.2, dx: -26, dy: 0 });
        } else {
          const ty = PHONE.y + 90 + hash01(k, 12) * (PHONE.h - 180);
          const dur = (PHONE.x - 14 - sx) / speed;
          const u = (tp - th) / dur;
          if (u < 1) {
            const e = u * u * (3 - 2 * u);
            streaks.push({ x: lerp(sx, PHONE.x - 14, u), y: lerp(y0, ty, e), a: 0.8 * calm, c: "61, 217, 235", w: 2.6, dx: -26, dy: -(ty - y0) * 0.05 });
          }
        }
      }
    }

    const shake = clicked && post < 0.4 ? Math.sin(post * 42) * (1 - post / 0.4) * 3.5 : 0;
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(shake, -shake * 0.6);

    // title
    ctx.font = "800 30px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("300 requests hit at once", 60, 74);
    ctx.font = "500 17px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("A shared Redis limit lets 100 per second through and turns the rest away", 60, 104);

    const btnScale = clicked && post < 0.25 ? 0.96 : 1;
    ctx.save();
    ctx.translate(1076, 76);
    ctx.scale(btnScale, btnScale);
    const done = clicked && post > 2.4;
    fillRoundRect(ctx, -142, -23, 284, 46, 23, done ? "#132018" : "#ff4d4f", done ? "#3ddc97" : undefined, 1.5);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = done ? "#3ddc97" : "#000000";
    drawCenteredText(ctx, !clicked ? "Try it: send 300 requests at once" : done ? "Spike absorbed ✓" : "Sending 300 requests…", 0, 5);
    ctx.restore();

    // shield glow, brighter while it is being hit
    const hit = Math.min(1, impactsRecently / 14);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const drawArc = (width: number, style: string) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let y = SH_Y0; y <= SH_Y1; y += 8) {
        if (y === SH_Y0) ctx.moveTo(shieldX(y), y);
        else ctx.lineTo(shieldX(y), y);
      }
      ctx.stroke();
    };
    drawArc(46, `rgba(61, 217, 235, ${0.05 + 0.1 * hit})`);
    drawArc(18, `rgba(61, 217, 235, ${0.12 + 0.25 * hit})`);
    drawArc(4, `rgba(190, 245, 252, ${0.75 + 0.25 * hit})`);
    ctx.restore();
    ctx.font = "700 15px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#3dd9eb";
    drawCenteredText(ctx, "100 req/s", shieldX(SH_Y0), SH_Y0 - 16);

    // impact rings and request streaks
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const r of rings) {
      ctx.strokeStyle = `rgba(255, 120, 110, ${r.a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineCap = "round";
    for (const s of streaks) {
      ctx.strokeStyle = `rgba(${s.c}, ${s.a})`;
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(s.x + s.dx, s.y + s.dy);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    ctx.restore();

    // the phone keeps playing: the requests that fit still reach real users
    drawGuardPhone(ctx, video, PHONE.x, PHONE.y, PHONE.w, PHONE.h, {
      glow: Math.min(1, arrivedRecently / 6),
      liked: false,
      likePop: 0,
    });
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    drawCenteredText(ctx, "A real user keeps watching", PHONE.x + PHONE.w / 2, PHONE.y + PHONE.h + 44);

    // counters, counted from the particles themselves
    ctx.font = "800 64px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#ff4d4f";
    ctx.fillText(String(rejected), 60, 680);
    ctx.fillStyle = "#3dd9eb";
    ctx.fillText(String(served), 330, 680);
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("turned away (429)", 62, 710);
    ctx.fillText("let through", 332, 710);

    if (!clicked) drawCursor(ctx, 1076, 76, -1);
    else if (post < 0.45) drawCursor(ctx, 1076, 76, post / 0.45);
    ctx.restore();
    return;
  }

  // Beat 3B (32.6 -> 37.4s, 4.8s): one service fails, its circuit breaker trips, the app keeps working
  const localT = t - 32.6;
  const enter = easeOutExpo(localT / 0.45);
  const FAIL_AT = 0.7;
  const TRIP_AT = 1.45;
  const failing = localT >= FAIL_AT;
  const tripped = localT >= TRIP_AT;
  const trip = clamp01((localT - TRIP_AT) / 0.22);

  ctx.save();
  ctx.globalAlpha = enter;
  ctx.font = "800 30px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("One service fails. The app stays up.", 60, 74);
  ctx.font = "500 17px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Every call has its own circuit breaker, so a fault can't spread", 60, 104);

  const GW = { x: 60, y: 300, w: 170, h: 220 };
  const BRK_X = 470;
  const SVC_X = 640;
  const rows = [
    { y: 205, code: "US", name: "user.rpc", job: "Profiles" },
    { y: 345, code: "VI", name: "video.rpc", job: "Feeds" },
    { y: 485, code: "IN", name: "interaction.rpc", job: "Likes" },
    { y: 625, code: "CO", name: "communication.rpc", job: "Notifications" },
  ];

  // gateway
  fillRoundRect(ctx, GW.x, GW.y, GW.w, GW.h, 18, "#141a24", "#3dd9eb", 2);
  drawBadge(ctx, GW.x + 65, GW.y + 52, "GW", "#3dd9eb", 40, 36);
  ctx.font = "700 18px ui-monospace, monospace";
  ctx.fillStyle = "#f5f5f5";
  drawCenteredText(ctx, "gateway", GW.x + GW.w / 2, GW.y + 130);
  ctx.font = "500 13px ui-monospace, monospace";
  ctx.fillStyle = "#64748b";
  drawCenteredText(ctx, ":8888", GW.x + GW.w / 2, GW.y + 154);

  rows.forEach((r, ri) => {
    const bad = ri === 3;
    const gx = GW.x + GW.w;
    const gy = GW.y + GW.h / 2;
    const wireTo = (x0: number, y0: number, x1: number, y1: number, col: string) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + 90, y0, x1 - 90, y1, x1, y1);
      ctx.stroke();
    };
    const okCol = "rgba(61, 220, 151, 0.45)";
    const cutCol = "rgba(255, 77, 79, 0.5)";
    wireTo(gx, gy, BRK_X - 36, r.y, okCol);
    ctx.save();
    if (bad && tripped) ctx.setLineDash([6, 8]);
    wireTo(BRK_X + 36, r.y, SVC_X, r.y, bad && tripped ? cutCol : okCol);
    ctx.restore();

    // calls flowing along the wire; on the failing row they error out, then stop dead at the open breaker
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 5; k++) {
      const u = (localT * 0.9 + k / 5 + ri * 0.13) % 1;
      const seg1 = u < 0.55;
      let px: number;
      let py: number;
      let col = "61, 220, 151";
      let alpha = 1;
      if (seg1) {
        const v = u / 0.55;
        const p = cubicPoint([gx, gy], [gx + 90, gy], [BRK_X - 126, r.y], [BRK_X - 36, r.y], v);
        px = p[0];
        py = p[1];
      } else {
        const v = (u - 0.55) / 0.45;
        if (bad && tripped) {
          // fail fast: the call is refused at the breaker in under a millisecond
          px = BRK_X - 36;
          py = r.y;
          col = "255, 77, 79";
          alpha = Math.max(0, 1 - v * 4);
        } else {
          px = lerp(BRK_X + 36, SVC_X, v);
          py = r.y;
          if (bad && failing) col = "255, 77, 79";
        }
      }
      ctx.fillStyle = `rgba(${col}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // the breaker: a physical switch with a lever and a status light
    const bx = BRK_X - 36;
    const by = r.y - 46;
    fillRoundRect(ctx, bx, by, 72, 92, 12, "#1a1f29", bad && tripped ? "#ff4d4f" : "#2e3747", 2);
    fillRoundRect(ctx, bx + 22, by + 14, 28, 64, 8, "#0b0e14", "#2e3747", 1);
    const leverUp = !(bad && tripped);
    const leverPos = bad ? lerp(0, 1, easeOutBack(trip)) : 0;
    const ly = by + 18 + leverPos * 30;
    fillRoundRect(ctx, bx + 24, ly, 24, 26, 6, leverUp ? "#d7dde6" : "#ff8a8c");
    ctx.fillStyle = bad && tripped ? "#ff4d4f" : "#3ddc97";
    ctx.beginPath();
    ctx.arc(bx + 60, by + 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (bad && tripped && localT - TRIP_AT < 0.5) {
      const f = (localT - TRIP_AT) / 0.5;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(BRK_X, r.y, 0, BRK_X, r.y, 40 + f * 110);
      g.addColorStop(0, `rgba(255, 140, 120, ${0.7 * (1 - f)})`);
      g.addColorStop(1, "rgba(255, 77, 79, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(BRK_X - 160, r.y - 160, 320, 320);
      for (let s = 0; s < 10; s++) {
        const ang = hash01(s, 9) * Math.PI * 2;
        const d = 20 + f * (60 + hash01(s, 10) * 60);
        ctx.strokeStyle = `rgba(255, 200, 150, ${1 - f})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(BRK_X + Math.cos(ang) * (d - 12), r.y + Math.sin(ang) * (d - 12));
        ctx.lineTo(BRK_X + Math.cos(ang) * d, r.y + Math.sin(ang) * d);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.font = "800 12px ui-monospace, monospace";
    ctx.fillStyle = bad && tripped ? "#ff4d4f" : "#64748b";
    drawCenteredText(ctx, bad && tripped ? "OPEN · <1 ms" : "closed", BRK_X, r.y + 64);

    // the service
    const flicker = bad && failing && !tripped ? (Math.sin(localT * 60) > 0 ? 1 : 0.35) : 1;
    const sCol = bad && failing ? "#ff4d4f" : "#3ddc97";
    ctx.save();
    ctx.globalAlpha = enter * flicker;
    fillRoundRect(ctx, SVC_X, r.y - 40, 220, 80, 14, bad && failing ? "#1c1215" : "#131922", sCol, 2);
    drawBadge(ctx, SVC_X + 16, r.y - 17, r.code, sCol, 40, 34);
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText(r.job, SVC_X + 70, r.y - 3);
    ctx.font = "500 12px ui-monospace, monospace";
    ctx.fillStyle = bad && failing ? "#ff8a8c" : "#94a3b8";
    ctx.fillText(bad && failing ? (tripped ? "paused, retried later" : "errors…") : r.name, SVC_X + 70, r.y + 19);
    ctx.restore();
  });

  // the phone: the user taps like while notifications are down, and it still works
  const TAP_AT = 2.5;
  const liked = localT >= TAP_AT;
  const [hx, hy] = drawGuardPhone(ctx, video, PHONE.x, PHONE.y, PHONE.w, PHONE.h, {
    glow: 0.5,
    liked,
    likePop: clamp01((localT - TAP_AT) / 0.6),
  });
  if (localT > 1.9 && localT < TAP_AT + 0.7) {
    const a = clamp01((localT - 1.9) / 0.4);
    const cx = lerp(PHONE.x + PHONE.w * 0.45, hx + 4, easeInOutCubic(clamp01((localT - 1.9) / 0.55)));
    const cy = lerp(PHONE.y + PHONE.h * 0.8, hy + 4, easeInOutCubic(clamp01((localT - 1.9) / 0.55)));
    ctx.save();
    ctx.globalAlpha = enter * a * (1 - clamp01((localT - TAP_AT - 0.4) / 0.3));
    drawCursor(ctx, cx, cy, liked ? (localT - TAP_AT) / 0.45 : -1);
    ctx.restore();
  }
  const pillY = PHONE.y + PHONE.h + 28;
  fillRoundRect(ctx, PHONE.x - 20, pillY, PHONE.w + 40, 34, 17, "rgba(61, 220, 151, 0.1)", "#3ddc97", 1.5);
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillStyle = "#3ddc97";
  drawCenteredText(ctx, liked ? "Like saved ✓  feeds still loading ✓" : "Likes and feeds: online", PHONE.x + PHONE.w / 2, pillY + 22);

  ctx.restore();
}

// ===========================================================================
// ACT 4: Live Scoring Arena + Video Preview & Architectural Blueprint Finale (37.4 -> 47.4s)
// ===========================================================================
function renderAct4(
  ctx: CanvasRenderingContext2D,
  t: number,
  video: HTMLVideoElement | null
) {
  const localT = t - 37.4;

  // Beat 4A (37.4 -> 43.2s, 5.8s): Live Stacked-Weight Scoring Arena + Real Video Mini-Phone + QoS Loop
  if (localT < 5.8) {
    const enter = easeOutExpo(localT / 0.45);
    ctx.save();
    ctx.globalAlpha = enter;

    fillRoundRect(ctx, 44, 34, LOGICAL_W - 88, 76, 16, "#101319", "#242b38", 1.5);
    drawBadge(ctx, 64, 52, "RC", "#3dd9eb", 40, 40);
    ctx.font = "800 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("A Feed That Learns From How You Watch", 120, 67);
    ctx.font = "500 15px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(
      "3-way recall → live multi-factor ranking + diversity cap → Kafka playback QoS feedback",
      120,
      92
    );

    // Left Column (44..310): 3 Recall Candidate Pools
    const pools = [
      { y: 204, code: "IN", title: "People you follow", sub: "Redis inbox ZSET", tone: "#3dd9eb" },
      { y: 360, code: "TR", title: "Trending right now", sub: "Kafka hot ZSET", tone: "#ffb020" },
      { y: 516, code: "GL", title: "Fresh + smooth QoS", sub: "global & stall rate", tone: "#a78bfa" },
    ];
    pools.forEach((p, idx) => {
      ctx.strokeStyle = "#252e3e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(298, p.y);
      ctx.bezierCurveTo(314, p.y, 316, 360, 332, 360);
      ctx.stroke();

      const u = (localT * 0.55 + idx * 0.3) % 1;
      const [px, py] = cubicPoint([298, p.y], [314, p.y], [316, 360], [332, 360], u);
      ctx.fillStyle = p.tone;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();

      fillRoundRect(ctx, 44, p.y - 54, 254, 108, 14, "#0b0e14", p.tone, 1.6);
      drawBadge(ctx, 62, p.y - 20, p.code, p.tone, 38, 38);
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.fillStyle = "#f5f5f5";
      ctx.fillText(p.title, 112, p.y - 4);
      ctx.font = "400 12px ui-monospace, monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(p.sub, 112, p.y + 18);
    });

    // Center Column (332..898): Live Stacked-Weight Scoring Arena
    fillRoundRect(ctx, 332, 130, 566, 464, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#64748b";
    ctx.fillText("LIVE MULTI-FACTOR RANKING ARENA", 356, 162);

    // Legend strip
    const weights = [
      { label: "0.5 Hot", tone: "#3dd9eb", x: 356 },
      { label: "0.2 Fresh", tone: "#a78bfa", x: 454 },
      { label: "0.2 Follow", tone: "#3ddc97", x: 562 },
      { label: "0.1 QoS", tone: "#ffb020", x: 682 },
    ];
    weights.forEach((w) => {
      fillRoundRect(ctx, w.x, 180, 10, 10, 2, w.tone);
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(w.label, w.x + 16, 189);
    });

    const barProg = easeOutExpo((localT - 0.35) / 1.5);
    const candidates = [
      {
        rank: "#1",
        title: "Midnight studio · @mika",
        parts: [0.42, 0.17, 0.2, 0.1],
        score: "0.92",
        badge: "TOP PICK",
        badgeTone: "#3dd9eb",
        dim: false,
      },
      {
        rank: "#2",
        title: "Lake light · @claire",
        parts: [0.34, 0.16, 0.2, 0.1],
        score: "0.86",
        badge: "FOLLOW BOOST",
        badgeTone: "#3ddc97",
        dim: false,
      },
      {
        rank: "#3",
        title: "Night drive · @sam",
        parts: [0.32, 0.18, 0.12, 0.09],
        score: "0.79",
        badge: "FRESH",
        badgeTone: "#a78bfa",
        dim: false,
      },
      {
        rank: "#4",
        title: "City rain · @kai (stall 18%)",
        parts: [0.24, 0.12, 0.05, 0.0],
        score: "0.41",
        badge: "DEMOTED · QoS",
        badgeTone: "#ff4d4f",
        dim: true,
      },
    ];

    candidates.forEach((c, i) => {
      const cy = 212 + i * 86;
      fillRoundRect(
        ctx,
        356,
        cy,
        518,
        74,
        12,
        c.dim ? "#131015" : "#121723",
        i === 0 ? "#3dd9eb" : c.dim ? "rgba(255, 77, 79, 0.45)" : "#232b3a",
        i === 0 ? 1.8 : 1.2
      );

      ctx.font = "800 13px ui-monospace, Menlo, monospace";
      ctx.fillStyle = c.badgeTone;
      ctx.fillText(c.rank, 372, cy + 25);

      ctx.font = "700 14px system-ui, sans-serif";
      ctx.fillStyle = c.dim ? "#94a3b8" : "#f5f5f5";
      ctx.fillText(c.title, 404, cy + 25);

      // Badge on right of card title
      ctx.font = "700 10px ui-monospace, monospace";
      const bw = ctx.measureText(c.badge).width + 18;
      fillRoundRect(ctx, 790 - bw, cy + 10, bw, 20, 10, "rgba(255,255,255,0.05)", c.badgeTone, 1);
      ctx.fillStyle = c.badgeTone;
      ctx.fillText(c.badge, 799 - bw, cy + 24);

      // Multi-color stacked bar
      const barX = 372;
      const barY = cy + 40;
      const fullW = 418;
      fillRoundRect(ctx, barX, barY, fullW, 18, 5, "#19202e");

      let curX = barX;
      const tones = ["#3dd9eb", "#a78bfa", "#3ddc97", "#ffb020"];
      c.parts.forEach((val, pi) => {
        if (val <= 0) return;
        const segW = val * fullW * barProg;
        if (segW > 1) {
          fillRoundRect(ctx, curX, barY + 2, segW - 1.5, 14, 3, tones[pi]);
          curX += segW;
        }
      });

      ctx.font = "800 16px ui-monospace, Menlo, monospace";
      ctx.fillStyle = c.dim ? "#ff4d4f" : "#f5f5f5";
      ctx.fillText(c.score, 812, cy + 48);
    });

    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#3ddc97";
    ctx.fillText("✓ seen-filter & per-author diversity cap enforced before response", 356, 574);

    // Arrow Center -> Right Mini-Phone
    ctx.strokeStyle = "#3dd9eb";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(898, 360);
    ctx.lineTo(920, 360);
    ctx.stroke();

    // Right Column (920..1236): Live Ranked 9:16 Mini-Phone Preview (Reuses Real <video>!)
    fillRoundRect(ctx, 920, 130, 316, 464, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#3dd9eb";
    ctx.fillText("SERVED TO YOUR PHONE", 944, 162);

    const phoneX = 978;
    const phoneY = 180;
    const phoneW = 200;
    const phoneH = 354;
    fillRoundRect(ctx, phoneX, phoneY, phoneW, phoneH, 16, "#06080c", "#2b3446", 2);

    ctx.save();
    roundRect(ctx, phoneX + 2, phoneY + 2, phoneW - 4, phoneH - 4, 14);
    ctx.clip();

    const hasVideo = Boolean(
      video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0
    );
    if (hasVideo && video) {
      drawVideoCover(ctx, video, phoneX, phoneY, phoneW, phoneH);
    } else {
      const grad = ctx.createLinearGradient(phoneX, phoneY, phoneX, phoneY + phoneH);
      grad.addColorStop(0, "#121826");
      grad.addColorStop(1, "#06080c");
      ctx.fillStyle = grad;
      ctx.fillRect(phoneX, phoneY, phoneW, phoneH);
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = i % 2 === 0 ? "rgba(61, 217, 235, 0.22)" : "rgba(255,255,255,0.06)";
        ctx.beginPath();
        ctx.arc(phoneX + phoneW / 2, phoneY + phoneH * 0.45, 20 + i * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const pScrim = ctx.createLinearGradient(0, phoneY + phoneH - 120, 0, phoneY + phoneH);
    pScrim.addColorStop(0, "rgba(0,0,0,0)");
    pScrim.addColorStop(1, "rgba(0,0,0,0.85)");
    ctx.fillStyle = pScrim;
    ctx.fillRect(phoneX, phoneY + phoneH - 120, phoneW, 120);

    fillRoundRect(ctx, phoneX + 12, phoneY + 12, 114, 24, 12, "rgba(61, 217, 235, 0.22)", "#3dd9eb", 1);
    ctx.font = "800 11px ui-monospace, monospace";
    ctx.fillStyle = "#3dd9eb";
    ctx.fillText("#1 · SCORE 0.92", phoneX + 22, phoneY + 28);

    ctx.font = "700 14px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("@mika", phoneX + 14, phoneY + phoneH - 42);
    ctx.font = "400 12px system-ui, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("Midnight studio", phoneX + 14, phoneY + phoneH - 22);
    ctx.restore();

    fillRoundRect(ctx, 944, 548, 128, 28, 14, "rgba(61, 220, 151, 0.12)", "#3ddc97", 1);
    ctx.font = "700 11px ui-monospace, monospace";
    ctx.fillStyle = "#3ddc97";
    ctx.fillText("watch 94% ✓", 964, 566);

    fillRoundRect(ctx, 1084, 548, 128, 28, 14, "rgba(255, 176, 32, 0.12)", "#ffb020", 1);
    ctx.fillStyle = "#ffb020";
    ctx.fillText("0 stalls ✓", 1108, 566);

    // Bottom Animated Kafka QoS Feedback Rail (Right -> Left)
    fillRoundRect(ctx, 44, 614, LOGICAL_W - 88, 92, 16, "#0b0e14", "#ffb020", 1.5);
    ctx.strokeStyle = "rgba(255, 176, 32, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(1160, 646);
    ctx.lineTo(120, 646);
    ctx.stroke();
    ctx.setLineDash([]);

    const fbLabels = ["watch:94%", "rebuffer:0", "like:+1"];
    fbLabels.forEach((lbl, idx) => {
      const u = (localT * 0.36 + idx * 0.33) % 1;
      const fx = lerp(1120, 160, u);
      fillRoundRect(ctx, fx - 46, 632, 92, 26, 13, "#1b1408", "#ffb020", 1.2);
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.fillStyle = "#ffb020";
      ctx.fillText(lbl, fx - 32, 649);
    });

    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText(
      "◀ Live Kafka QoS Feedback Loop: completion rate & buffering events tune your next batch immediately.",
      120,
      688
    );

    ctx.restore();
    return;
  }

  // Beat 4B (43.2 -> 47.4s, 4.2s): Metric-Anchored Architectural Blueprint Finale
  const finaleT = localT - 5.8;
  const p = easeOutExpo(finaleT / 0.65);
  ctx.save();
  ctx.globalAlpha = p;

  // Faint Star-Topology Watermark behind Title
  ctx.strokeStyle = "rgba(61, 217, 235, 0.12)";
  ctx.lineWidth = 1.5;
  const gwPt: [number, number] = [LOGICAL_W / 2, 110];
  [210, 495, 785, 1070].forEach((tx) => {
    ctx.beginPath();
    ctx.moveTo(gwPt[0], gwPt[1]);
    ctx.lineTo(tx, 410);
    ctx.stroke();
  });

  ctx.textAlign = "center";
  ctx.font = "800 76px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("reelzero", LOGICAL_W / 2, 224);

  ctx.font = "500 22px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText("A full-stack short-video platform you can look inside — live.", LOGICAL_W / 2, 274);
  ctx.textAlign = "left";

  // 4 Live-Metric Architecture Summary Cards
  const cards = [
    { metric: "11.1 ms", name: "Trace", sub: "Redis Lua hot path", tone: "#3dd9eb", x: 64 },
    { metric: "41.0 ms", name: "Pipelines", sub: "1,284-follower fan-out", tone: "#ffb020", x: 356 },
    { metric: "100 req/s", name: "Guards", sub: "429 shield + CB isolate", tone: "#ff4d4f", x: 648 },
    { metric: "3-Way", name: "Recommend", sub: "QoS Kafka feedback", tone: "#3ddc97", x: 940 },
  ];

  cards.forEach((c, i) => {
    const lift = easeOutExpo((finaleT - i * 0.12) / 0.6);
    const cy = 368 + (1 - lift) * 24;
    fillRoundRect(ctx, c.x, cy, 272, 168, 16, "#0d1119", c.tone, 1.6);

    ctx.font = "800 34px ui-monospace, Menlo, monospace";
    ctx.fillStyle = c.tone;
    ctx.fillText(c.metric, c.x + 24, cy + 62);

    ctx.font = "700 19px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText(c.name, c.x + 24, cy + 106);

    ctx.font = "400 14px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(c.sub, c.x + 24, cy + 134);
  });

  ctx.textAlign = "center";
  ctx.font = "500 16px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(
    "Go / go-zero  ·  4 Isolated gRPC Services  ·  Next.js  ·  Redis · Kafka · MySQL · OpenTelemetry",
    LOGICAL_W / 2,
    632
  );
  ctx.textAlign = "left";

  ctx.restore();
}

// ===========================================================================
// CONTROLLER FACTORY (Retina 2D Canvas + Real HTML5 Video, zero WebGL overhead)
// ===========================================================================
/** Shot changes inside acts (film seconds); paintFrame pans between the two shots. */
const SHOT_CUTS = [8.45, 18.6, 21.6, 32.6, 43.2];

/** Pure frame painter: no DOM, so `v4r frames` / `v4r check` can render it headless. */
function paintFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  cssW: number,
  cssH: number,
  burstAge: number, video: HTMLVideoElement | null = null
) {
  const act = actFromTime(t);

  ctx.fillStyle = "#050608";
  ctx.fillRect(0, 0, cssW, cssH);

  // Subtle ambient mood glow
  const glowColor =
    act === 2
      ? "rgba(255, 176, 32, 0.08)"
      : act === 3
        ? "rgba(255, 77, 79, 0.09)"
        : act === 4
          ? "rgba(61, 220, 151, 0.08)"
          : "rgba(61, 217, 235, 0.08)";
  const radGrad = ctx.createRadialGradient(
    cssW * 0.5,
    cssH * 0.45,
    0,
    cssW * 0.5,
    cssH * 0.45,
    Math.max(cssW, cssH) * 0.65
  );
  radGrad.addColorStop(0, glowColor);
  radGrad.addColorStop(1, "rgba(5, 6, 8, 0)");
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, cssW, cssH);

  const scale = Math.min(cssW / LOGICAL_W, cssH / LOGICAL_H);
  const ox = (cssW - LOGICAL_W * scale) / 2;
  const oy = (cssH - LOGICAL_H * scale) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const drawAt = (tt: number) => {
    const a = actFromTime(tt);
    if (a === 0) renderAct0(ctx, tt, video);
    else if (a === 1) renderAct1(ctx, tt, video);
    else if (a === 2) renderAct2(ctx, tt, video);
    else if (a === 3) renderAct3(ctx, tt, burstAge, video);
    else renderAct4(ctx, tt, video);
  };
  // slow camera drift: the frame is never a still slide, even while the viewer reads
  const a0 = ACT_START_TIMES[act];
  const a1 = act < 4 ? ACT_START_TIMES[act + 1] : TOTAL_DURATION;
  const drift = 1 + 0.02 * clamp01((t - a0) / (a1 - a0));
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

export function createReelzeroScene(
  canvas: HTMLCanvasElement,
  callbacks: ReelzeroSceneCallbacks
): ReelzeroSceneController | null {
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

  let video: HTMLVideoElement | null = null;
  let videoReady = false;
  let videoFailed = false;
  let lastVideoSceneIdx = 0;

  if (typeof document !== "undefined") {
    video = document.createElement("video");
    video.src = "/videos/reelzero-demo.mp4";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.addEventListener("loadeddata", () => {
      videoReady = true;
      syncVideoPlayback(lastAct, timelineTime);
    });
    video.addEventListener("error", () => {
      videoFailed = true;
    });
    video.load();
  }

  let timelineTime = 0;
  let isPlaying = true;
  let lastAct = 0;
  let lastNow = performance.now();
  let burstTriggeredAt = -10;
  let rafId = 0;

  const syncVideoPlayback = (act: number, t: number) => {
    if (!video || !videoReady || videoFailed) return;
    const showVideo = isPlaying && (act <= 3 || (act === 4 && t < 43.2));
    if (showVideo) {
      if (video.paused) {
        void video.play().catch(() => {
          // Ignore autoplay block; fallback optical rings remain active if needed.
        });
      }
    } else if (!video.paused) {
      video.pause();
    }
  };

  const syncVideoTabSeek = (t: number) => {
    if (!video || !videoReady || videoFailed) return;
    if (t >= ACT_START_TIMES[1]) return;
    const activeSceneIdx = t >= 1.4 ? 1 : 0;
    if (activeSceneIdx !== lastVideoSceneIdx) {
      lastVideoSceneIdx = activeSceneIdx;
      if (Number.isFinite(video.duration) && video.duration > 2) {
        video.currentTime = activeSceneIdx === 1 ? video.duration * 0.48 : 0.1;
      }
    }
  };

  const drawFrame = (t: number, _act: number) => {
    const burstAge = burstTriggeredAt >= 0 ? Math.max(0, t - burstTriggeredAt) : -1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const activeVideo = video && videoReady && !videoFailed ? video : null;
    paintFrame(ctx, t, cssW, cssH, burstAge, activeVideo);
  };

  const animate = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;

    if (isPlaying) {
      timelineTime += dt;
      if (timelineTime >= TOTAL_DURATION) {
        timelineTime -= TOTAL_DURATION;
        burstTriggeredAt = -10;
        lastVideoSceneIdx = 0;
        if (video && videoReady && !videoFailed) {
          video.currentTime = 0;
        }
      }
    }

    const t = timelineTime;
    const act = actFromTime(t);
    if (act !== lastAct) {
      lastAct = act;
      callbacks.onActChange(act);
    }

    syncVideoTabSeek(t);
    syncVideoPlayback(act, t);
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
    setAct(act: number) {
      const clamped = Math.max(0, Math.min(ACT_START_TIMES.length - 1, Math.floor(act)));
      timelineTime = ACT_START_TIMES[clamped] + 0.05;
      lastAct = clamped;
      burstTriggeredAt = -10;
      if (clamped === 0) lastVideoSceneIdx = 0;
      syncVideoPlayback(clamped, timelineTime);
      drawFrame(timelineTime, clamped);
      callbacks.onActChange(clamped);
    },
    setPlaying(playing: boolean) {
      isPlaying = playing;
      syncVideoPlayback(lastAct, timelineTime);
    },
    replay() {
      timelineTime = 0;
      isPlaying = true;
      lastAct = 0;
      burstTriggeredAt = -10;
      lastVideoSceneIdx = 0;
      if (video && videoReady && !videoFailed) {
        video.currentTime = 0;
      }
      syncVideoPlayback(0, 0);
      drawFrame(0, 0);
      callbacks.onActChange(0);
    },
    triggerBurst() {
      timelineTime = ACT_START_TIMES[3] + 0.05;
      isPlaying = true;
      lastAct = 3;
      burstTriggeredAt = timelineTime;
      syncVideoPlayback(3, timelineTime);
      drawFrame(timelineTime, 3);
      callbacks.onActChange(3);
    },
    dispose() {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
        video = null;
      }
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
  TRIGGER_AT: ACT_START_TIMES[3] + 0.05,
  captionAt: captionForTime,
  renderFrame: (ctx: CanvasRenderingContext2D, t: number, w: number, h: number, triggerAge = -1) =>
    paintFrame(ctx, t, w, h, triggerAge),
  createScene: (canvas: HTMLCanvasElement, cb: ReelzeroSceneCallbacks) => {
    const c = createReelzeroScene(canvas, cb);
    return c && { ...c, trigger: () => c.triggerBurst() };
  },
};
export const { STAGE, SCRIPT, TRIGGER_AT, captionAt, renderFrame, createScene } = film;
