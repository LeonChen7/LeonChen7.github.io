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
    return "Behind the scenes · Kafka climbs the live Trending ZSET while a 5s batch ring flushes Redis → MySQL";
  }
  if (t < 27.2) {
    return "Fan-out on write · One new post ripples into 1,284 followers' inbox ZSETs in 41.0 ms";
  }
  if (t < 32.6) {
    return "Traffic spike shield · 300 requests at once: Redis 100 req/s limiter blocks excess 429s live";
  }
  if (t < 37.4) {
    return "Fault isolation · Notifications pause automatically when failing; likes & feeds stay 100% online";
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

  // Beat 1B (8.45 -> 15.4s, 6.95s): Unhurried Kinetic Hop Flow + Plain & Tech Waterfall
  const localT = t - 8.45;
  const enter = easeOutExpo(localT / 0.5);
  ctx.save();
  ctx.globalAlpha = enter;

  // Top Trace Header Bar
  fillRoundRect(ctx, 44, 34, LOGICAL_W - 88, 78, 16, "#101319", "#242b38", 1.5);
  drawBadge(ctx, 64, 53, "♥", "#ff3b5c", 40, 40);
  ctx.font = "800 24px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("Instant Like — 11.1 ms", 120, 68);
  ctx.font = "500 15px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(
    "Don't make users wait for the database  ·  gateway → interaction.rpc → Redis Lua",
    120,
    94
  );

  fillRoundRect(ctx, LOGICAL_W - 252, 50, 188, 46, 23, "rgba(61,217,235,0.14)", "#3dd9eb", 1.5);
  ctx.font = "800 20px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#3dd9eb";
  ctx.fillText("11.1 ms total", LOGICAL_W - 232, 80);

  // Upper Stage: 4-Node Sync Hop Flow
  fillRoundRect(ctx, 44, 132, LOGICAL_W - 88, 206, 18, "#0b0e14", "#1f2633", 1.5);
  ctx.font = "700 13px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#64748b";
  ctx.fillText("WHAT HAPPENS WHILE YOUR FINGER LIFTS OFF THE SCREEN", 72, 166);

  const nodes = [
    { x: 145, code: "UI", name: "Your Tap", sub: "Next.js · tap ♥", ms: "0.0 ms", tone: "#ff3b5c" },
    {
      x: 465,
      code: "GW",
      name: "Front Door",
      sub: "gateway :8888 · auth",
      ms: "0.6 ms",
      tone: "#3dd9eb",
    },
    {
      x: 785,
      code: "IN",
      name: "Like Service",
      sub: "interaction.rpc · gRPC",
      ms: "4.8 ms",
      tone: "#3dd9eb",
    },
    {
      x: 1105,
      code: "RD",
      name: "Fast Memory",
      sub: "Redis 7 · Lua atomic",
      ms: "1.9 ms",
      tone: "#a78bfa",
    },
  ];

  // Connecting rails
  ctx.strokeStyle = "#222a38";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, 240);
  ctx.lineTo(nodes[3].x, 240);
  ctx.stroke();

  // Calm 2.8s cyan comet round-trip
  const cycle = (localT / 2.8) % 1;
  const tripX =
    cycle < 0.6
      ? lerp(nodes[0].x, nodes[3].x, easeInOutCubic(cycle / 0.6))
      : lerp(nodes[3].x, nodes[0].x, easeInOutCubic((cycle - 0.6) / 0.4));

  ctx.strokeStyle = "rgba(61, 217, 235, 0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, 240);
  ctx.lineTo(tripX, 240);
  ctx.stroke();

  // Comet head
  ctx.fillStyle = "#3dd9eb";
  ctx.beginPath();
  ctx.arc(tripX, 240, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(61, 217, 235, 0.25)";
  ctx.beginPath();
  ctx.arc(tripX, 240, 18, 0, Math.PI * 2);
  ctx.fill();

  const hopReveal = clamp01(localT / 1.8);
  nodes.forEach((n, idx) => {
    const lit = hopReveal >= idx / 3.4;
    fillRoundRect(
      ctx,
      n.x - 110,
      196,
      220,
      114,
      14,
      lit ? "#141923" : "#0e1118",
      lit ? n.tone : "#232a36",
      lit ? 2 : 1.5
    );
    drawBadge(ctx, n.x - 92, 214, n.code, n.tone, 38, 34);
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText(n.name, n.x - 42, 237);
    ctx.font = "500 13px ui-monospace, monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(n.sub, n.x - 92, 274);
    ctx.font = "700 14px ui-monospace, monospace";
    ctx.fillStyle = n.tone;
    ctx.fillText(n.ms, n.x - 92, 296);
  });

  // Lower Stage: Gantt Waterfall
  fillRoundRect(ctx, 44, 358, LOGICAL_W - 88, 286, 18, "#0b0e14", "#1f2633", 1.5);
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("Where the 11.1 ms went", 72, 394);
  ctx.font = "500 13px ui-monospace, monospace";
  ctx.fillStyle = "#64748b";
  ctx.fillText("TIMELINE  (0 ms ────────────────────────────────────────────────▶ 11.1 ms)", 480, 394);

  const spans = [
    {
      label: "gateway · check login & rate limit",
      start: 0.0,
      dur: 0.16,
      ms: "0.6 ms",
      tone: "#3dd9eb",
    },
    {
      label: "interaction.rpc · handle LikeVideo",
      start: 0.14,
      dur: 0.68,
      ms: "4.8 ms",
      tone: "#3dd9eb",
    },
    {
      label: "redis · atomic save in memory (Lua)",
      start: 0.28,
      dur: 0.34,
      ms: "1.9 ms",
      tone: "#a78bfa",
    },
    {
      label: "mysql · skipped on hot path (saved later)",
      start: 0.65,
      dur: 0.0,
      ms: "0.0 ms",
      tone: "#3ddc97",
    },
  ];

  const barAnim = easeOutExpo((localT - 0.8) / 1.6);
  spans.forEach((sp, i) => {
    const ry = 446 + i * 48;
    ctx.font = "600 15px ui-monospace, Menlo, monospace";
    ctx.fillStyle = sp.dur === 0 ? "#3ddc97" : "#e2e8f0";
    ctx.fillText(sp.label, 72, ry);

    const trackX = 480;
    const trackW = 600;
    fillRoundRect(ctx, trackX, ry - 15, trackW, 20, 6, "#131822");
    if (sp.dur > 0) {
      fillRoundRect(
        ctx,
        trackX + sp.start * trackW,
        ry - 15,
        Math.max(12, sp.dur * trackW * barAnim),
        20,
        6,
        sp.tone
      );
    }

    ctx.font = "700 15px ui-monospace, Menlo, monospace";
    ctx.fillStyle = sp.tone;
    ctx.fillText(sp.ms, 1110, ry);
  });

  // Bottom Amber Teaser Strip (appears at t = 12.2s, ~3.2s read time)
  const teaserSlide = easeOutExpo((t - 12.2) / 0.65);
  ctx.save();
  ctx.globalAlpha = enter * teaserSlide;
  fillRoundRect(
    ctx,
    44,
    664,
    LOGICAL_W - 88,
    58,
    14,
    "rgba(255, 176, 32, 0.12)",
    "#ffb020",
    1.5
  );
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillStyle = "#ffb020";
  ctx.fillText(
    "The heart is already red — next, watch background workers finish saving safely  ›",
    72,
    699
  );
  ctx.restore();

  ctx.restore();
}

// ===========================================================================
// ACT 2: Pipelines — Live Kafka Rank Climb, 5s Batch Ring & Radial Fan-Out (15.4 -> 27.2s)
// ===========================================================================
function renderAct2(ctx: CanvasRenderingContext2D, t: number) {
  // Beat 2A (15.4 -> 21.6s, 6.2s): Dual-Track Live Background Machinery
  if (t < 21.6) {
    const localT = t - 15.4;
    const enter = easeOutExpo(localT / 0.45);
    ctx.save();
    ctx.globalAlpha = enter;

    // Header
    fillRoundRect(ctx, 44, 34, LOGICAL_W - 88, 76, 16, "#101319", "#242b38", 1.5);
    drawBadge(ctx, 64, 52, "KF", "#ffb020", 40, 40);
    ctx.font = "800 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("Work Continues Behind the Scenes", 120, 67);
    ctx.font = "500 15px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(
      "Your phone already got 200 OK (11.1 ms) — Kafka & a 5s batch syncer finish the heavy work",
      120,
      92
    );

    fillRoundRect(ctx, LOGICAL_W - 246, 51, 182, 42, 21, "rgba(61, 220, 151, 0.14)", "#3ddc97", 1.4);
    ctx.font = "800 15px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#3ddc97";
    ctx.fillText("♥ 1,401 · 200 OK", LOGICAL_W - 224, 77);

    // TRACK 1 (Upper Band: y = 130..404): Live Kafka Partition Stream -> Live Re-Ordering Leaderboard
    // Left Half: Kafka 3-Partition Conveyor Belt
    fillRoundRect(ctx, 44, 130, 592, 274, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#ffb020";
    ctx.fillText("TRACK 1 · KAFKA EVENT STREAM (like-events)", 70, 164);

    const beltLabels = ["P0", "P1", "P2"];
    const packetLabels = ["vid:v_01", "trace:7a3f", "hot:+1"];
    for (let i = 0; i < 3; i++) {
      const ly = 216 + i * 58;
      fillRoundRect(ctx, 70, ly - 15, 42, 30, 6, "#171c26", "#ffb020", 1.2);
      ctx.font = "700 12px ui-monospace, Menlo, monospace";
      ctx.fillStyle = "#ffb020";
      ctx.fillText(beltLabels[i], 82, ly + 4);

      // Conveyor track
      ctx.strokeStyle = "#262f40";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(120, ly);
      ctx.lineTo(448, ly);
      ctx.stroke();

      // Animated moving message packet
      const u = (localT * 0.52 + i * 0.34) % 1;
      const px = lerp(136, 424, u);
      fillRoundRect(ctx, px - 42, ly - 13, 84, 26, 6, "#1e170d", "#ffb020", 1.3);
      ctx.font = "700 11px ui-monospace, Menlo, monospace";
      ctx.fillStyle = "#ffb020";
      ctx.fillText(packetLabels[i], px - 30, ly + 4);
    }

    // Consumer Box on right side of Track 1 Left
    fillRoundRect(ctx, 466, 198, 144, 152, 14, "#141923", "#ffb020", 1.8);
    drawBadge(ctx, 518, 218, "VI", "#ffb020", 40, 34);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("video.rpc", 502, 276);
    ctx.font = "500 12px ui-monospace, monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("updates hot ZSET", 482, 300);
    ctx.fillStyle = "#ffb020";
    ctx.fillText("+212 ms async", 490, 326);

    // Right Half: LIVE TRENDING LEADERBOARD (Midnight studio overtakes #3 -> #1!)
    fillRoundRect(ctx, 656, 130, 580, 274, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#3dd9eb";
    ctx.fillText("LIVE TRENDING LEADERBOARD  ·  Redis ZSET RE-SCORING", 682, 164);

    const climb = easeInOutCubic((localT - 1.1) / 1.4);
    const slotY = [214, 278, 342];
    const items = [
      {
        title: "Lake light · @claire",
        likes: "1,398 ♥",
        y: lerp(slotY[0], slotY[1], climb),
        hero: false,
      },
      {
        title: "Night drive · @sam",
        likes: "1,390 ♥",
        y: lerp(slotY[1], slotY[2], climb),
        hero: false,
      },
      {
        title: "Midnight studio · @mika",
        likes: climb > 0.3 ? "1,401 ♥" : "1,400 ♥",
        y: lerp(slotY[2], slotY[0], climb),
        hero: true,
      },
    ];

    // Draw non-hero first so hero slides cleanly on top
    const ordered = [...items.filter((it) => !it.hero), ...items.filter((it) => it.hero)];
    ordered.forEach((it) => {
      const rankNum = it.hero ? (climb > 0.65 ? "#1" : climb > 0.25 ? "#2" : "#3") : it.title.startsWith("Lake") ? (climb > 0.65 ? "#2" : "#1") : (climb > 0.65 ? "#3" : "#2");
      fillRoundRect(
        ctx,
        682,
        it.y - 24,
        528,
        48,
        10,
        it.hero && climb > 0.2 ? "#161d2b" : "#11161f",
        it.hero && climb > 0.5 ? "#ffb020" : "#222b3a",
        it.hero && climb > 0.5 ? 1.8 : 1.2
      );
      ctx.font = "800 14px ui-monospace, Menlo, monospace";
      ctx.fillStyle = it.hero && climb > 0.5 ? "#ffb020" : "#64748b";
      ctx.fillText(rankNum, 700, it.y + 5);

      ctx.font = it.hero ? "700 15px system-ui, sans-serif" : "500 15px system-ui, sans-serif";
      ctx.fillStyle = it.hero ? "#f5f5f5" : "#cbd5e1";
      ctx.fillText(it.title, 742, it.y + 5);

      if (it.hero && climb > 0.7) {
        fillRoundRect(ctx, 1020, it.y - 12, 62, 24, 12, "rgba(255, 176, 32, 0.18)", "#ffb020", 1);
        ctx.font = "800 12px ui-monospace, monospace";
        ctx.fillStyle = "#ffb020";
        ctx.fillText("▲ +2", 1034, it.y + 4);
      }

      ctx.font = "700 13px ui-monospace, Menlo, monospace";
      ctx.fillStyle = it.hero ? "#ff3b5c" : "#94a3b8";
      ctx.fillText(it.likes, 1114, it.y + 5);
    });

    // TRACK 2 (Lower Band: y = 424..718): Redis Write-Behind Buffer -> 5s Ring -> Single MySQL Batch Flush
    fillRoundRect(ctx, 44, 424, LOGICAL_W - 88, 294, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#a78bfa";
    ctx.fillText("TRACK 2 · REDIS WRITE-BEHIND BUFFER → 5-SECOND MYSQL BATCH SYNCER", 72, 458);

    // Stage A: Redis Dirty Buffer
    fillRoundRect(ctx, 72, 480, 390, 210, 14, "#121622", "#a78bfa", 1.5);
    drawBadge(ctx, 92, 498, "RD", "#a78bfa", 36, 30);
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("Redis dirty write buffer", 140, 519);
    ctx.font = "400 13px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Absorbs bursty likes in memory — zero DB locks", 92, 548);

    const dirtyChips = ["v_01 +1", "v_09 +1", "v_04 +1", "v_12 +1"];
    const flushed = localT >= 3.6;
    const chipReveal = Math.min(4, Math.max(1, Math.floor(localT / 0.75) + 1));
    dirtyChips.forEach((lbl, idx) => {
      const cx = 92 + (idx % 2) * 176;
      const cy = 576 + Math.floor(idx / 2) * 46;
      const visible = idx < chipReveal && !flushed;
      fillRoundRect(
        ctx,
        cx,
        cy,
        160,
        34,
        8,
        visible ? "rgba(167, 139, 250, 0.16)" : "#151a26",
        visible ? "#a78bfa" : "#222938",
        1.2
      );
      ctx.font = "700 13px ui-monospace, monospace";
      ctx.fillStyle = visible ? "#e9d5ff" : "#475569";
      ctx.fillText(flushed ? "flushed ✓" : lbl, cx + 18, cy + 21);
    });

    // Stage B: 5s Countdown Ring (Center)
    const ringX = 640;
    const ringY = 585;
    const syncP = clamp01(localT / 3.6);

    ctx.strokeStyle = "#1e2533";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(ringX, ringY, 64, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = flushed ? "#3ddc97" : "#a78bfa";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(ringX, ringY, 64, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * syncP);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "800 22px ui-monospace, Menlo, monospace";
    ctx.fillStyle = flushed ? "#3ddc97" : "#f5f5f5";
    ctx.fillText(flushed ? "FLUSH ✓" : `${Math.max(0.1, (1 - syncP) * 5).toFixed(1)}s`, ringX, ringY + 4);
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(flushed ? "BATCH SENT" : "5s SYNCER", ringX, ringY + 26);
    ctx.textAlign = "left";

    // Connecting rails to/from ring
    ctx.strokeStyle = "#262f40";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(462, ringY);
    ctx.lineTo(564, ringY);
    ctx.moveTo(716, ringY);
    ctx.lineTo(818, ringY);
    ctx.stroke();

    if (flushed) {
      const shootP = clamp01((localT - 3.6) / 0.55);
      const bx = lerp(716, 810, shootP);
      ctx.fillStyle = "#3ddc97";
      ctx.beginPath();
      ctx.arc(bx, ringY, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stage C: MySQL Batch Persistence
    const mysqlReady = localT >= 4.05;
    fillRoundRect(
      ctx,
      818,
      480,
      390,
      210,
      14,
      mysqlReady ? "#0f1c18" : "#121622",
      mysqlReady ? "#3ddc97" : "#252e3d",
      mysqlReady ? 2 : 1.5
    );
    drawBadge(ctx, 838, 498, "DB", mysqlReady ? "#3ddc97" : "#64748b", 36, 30);
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("MySQL disk persistence", 886, 519);

    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillStyle = mysqlReady ? "#3ddc97" : "#94a3b8";
    ctx.fillText(
      mysqlReady ? "Batch written ✓  (4 counters in 1 SQL query)" : "Standby — zero hot-path writes",
      838,
      572
    );
    ctx.font = "400 14px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("100 user taps turn into 1 calm disk write", 838, 604);
    ctx.fillText("Trace IDs travel across Kafka headers end-to-end.", 838, 630);

    if (mysqlReady) {
      fillRoundRect(ctx, 838, 646, 146, 26, 13, "rgba(61, 220, 151, 0.18)", "#3ddc97", 1.2);
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillStyle = "#3ddc97";
      ctx.fillText("DURABLE ON DISK ✓", 850, 663);
    }

    ctx.restore();
    return;
  }

  // Beat 2B (21.6 -> 27.2s, 5.6s): Radial Broadcast Shockwave + 3 Live Follower Inbox Previews
  const localT = t - 21.6;
  const enter = easeOutExpo(localT / 0.45);
  ctx.save();
  ctx.globalAlpha = enter;

  fillRoundRect(ctx, 44, 34, LOGICAL_W - 88, 686, 22, "#0b0e14", "#242c3b", 1.5);

  const count = Math.min(1284, Math.round(easeOutExpo(localT / 2.2) * 1284));
  ctx.font = "700 14px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#3dd9eb";
  ctx.fillText("FAN-OUT ON WRITE  ·  POST /videos", 76, 80);

  ctx.font = "800 36px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText(`One post reached ${count.toLocaleString("en-US")} followers' feeds`, 76, 128);

  fillRoundRect(ctx, LOGICAL_W - 244, 82, 168, 46, 23, "rgba(61,217,235,0.16)", "#3dd9eb", 1.5);
  ctx.font = "800 20px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#3dd9eb";
  ctx.fillText("in 41.0 ms", LOGICAL_W - 220, 112);

  // Left Stage: Radial Broadcast Constellation (Center creator -> 3 rings of followers)
  fillRoundRect(ctx, 76, 154, 684, 430, 16, "#080b10", "#1b2230", 1.2);
  const cx = 418;
  const cy = 368;
  const waveNorm = easeOutExpo(localT / 2.6);

  // Expanding shockwave rings
  for (let w = 0; w < 2; w++) {
    const rp = ((localT * 0.48 + w * 0.5) % 1);
    ctx.strokeStyle = `rgba(61, 217, 235, ${(1 - rp) * 0.35})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 48 + rp * 255, 36 + rp * 155, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const rings = [
    { r: 105, count: 14, thresh: 0.16 },
    { r: 162, count: 22, thresh: 0.42 },
    { r: 218, count: 28, thresh: 0.68 },
  ];

  rings.forEach((ring) => {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + ring.r * 0.01;
      const fx = cx + Math.cos(ang) * ring.r * 1.32;
      const fy = cy + Math.sin(ang) * ring.r * 0.72;
      const lit = waveNorm >= ring.thresh + (i / ring.count) * 0.18;

      if (lit) {
        ctx.strokeStyle = "rgba(61, 217, 235, 0.18)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(fx, fy);
        ctx.stroke();

        ctx.fillStyle = "rgba(61, 217, 235, 0.25)";
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? "#3dd9eb" : "#1c2433";
      ctx.beginPath();
      ctx.arc(fx, fy, lit ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Center Creator Post Badge
  fillRoundRect(ctx, cx - 54, cy - 36, 108, 72, 12, "#131a26", "#3dd9eb", 2);
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("@mika", cx - 22, cy - 8);
  ctx.font = "700 11px ui-monospace, monospace";
  ctx.fillStyle = "#3dd9eb";
  ctx.fillText("NEW POST", cx - 30, cy + 16);

  // Right Stage: 3 Live Follower Redis Inbox Previews
  fillRoundRect(ctx, 780, 154, 424, 430, 16, "#080b10", "#1b2230", 1.2);
  ctx.font = "700 12px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#64748b";
  ctx.fillText("LIVE FOLLOWER INBOXES (feed:inbox:{uid})", 804, 188);

  const followers = [
    { name: "@alex", oldTitle: "Morning coffee · @sam", delay: 0.9 },
    { name: "@claire", oldTitle: "Night city · @kai", delay: 1.35 },
    { name: "@sam", oldTitle: "Studio lights · @ren", delay: 1.8 },
  ];

  followers.forEach((fl, idx) => {
    const iy = 212 + idx * 122;
    const arrive = easeOutExpo((localT - fl.delay) / 0.55);

    fillRoundRect(ctx, 804, iy, 376, 104, 12, "#121722", arrive > 0.5 ? "#3dd9eb" : "#222b3a", 1.4);
    ctx.font = "700 13px ui-monospace, monospace";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`${fl.name} · Following feed`, 822, iy + 24);

    // Clip inner list inside mini inbox card
    ctx.save();
    roundRect(ctx, 818, iy + 34, 348, 60, 8);
    ctx.clip();

    // Old item slides down as new item drops in
    const oldY = iy + 40 + arrive * 32;
    fillRoundRect(ctx, 822, oldY, 340, 24, 6, "#181f2c");
    ctx.font = "400 12px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(fl.oldTitle, 834, oldY + 16);

    if (arrive > 0.02) {
      const newY = lerp(iy + 6, iy + 38, arrive);
      fillRoundRect(ctx, 822, newY, 340, 28, 6, "rgba(61, 217, 235, 0.16)", "#3dd9eb", 1.2);
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillStyle = "#3dd9eb";
      ctx.fillText("NEW · Midnight studio · @mika", 834, newY + 18);
    }

    ctx.restore();
  });

  // Bottom Explainer Card
  fillRoundRect(ctx, 76, 604, LOGICAL_W - 152, 92, 14, "#121722", "#222b3b", 1.5);
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("Why the Following tab opens instantly", 104, 640);
  ctx.font = "500 15px ui-monospace, Menlo, monospace";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(
    "Publishing pipelines ZADD into every follower's Redis sorted set upfront — so reading is one fast range query.",
    104,
    670
  );

  ctx.restore();
}

// ===========================================================================
// ACT 3: Guards — 300-Req Burst Shield & Star-Topology Fault Isolation (27.2 -> 37.4s)
// ===========================================================================
function renderAct3(ctx: CanvasRenderingContext2D, t: number, burstAge: number) {
  // Beat 3A (27.2 -> 32.6s, 5.4s): Traffic Spike Shield
  if (t < 32.6) {
    const localT = t - 27.2;
    const enter = easeOutExpo(localT / 0.4);
    const manualBurst = burstAge >= 0;
    const activeAge = manualBurst ? burstAge : localT;
    const clickThreshold = manualBurst ? 0.12 : 0.65;
    const clicked = activeAge >= clickThreshold;
    const postClick = Math.max(0, activeAge - clickThreshold);

    // Crisp impact recoil right on burst trigger
    const impact =
      clicked && postClick < 0.4
        ? Math.sin(postClick * 42) * (1 - postClick / 0.4) * 3.5
        : 0;

    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(impact, -impact * 0.6);

    // Header + Crimson CTA Button
    fillRoundRect(ctx, 44, 34, LOGICAL_W - 88, 78, 16, "#101319", "#242b38", 1.5);
    drawBadge(ctx, 64, 53, "GW", "#ff4d4f", 40, 40);
    ctx.font = "800 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("Traffic Spike Shield · 300 Requests at Once", 120, 68);
    ctx.font = "500 15px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(
      "Shared 100 req/s Redis limit blocks floods automatically — real users stay fast",
      120,
      94
    );

    const btnScale = clicked && postClick < 0.25 ? 0.96 : 1;
    ctx.save();
    ctx.translate(1070, 73);
    ctx.scale(btnScale, btnScale);
    fillRoundRect(ctx, -142, -23, 284, 46, 23, "#ff4d4f");
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = "#000000";
    const btnTxt = clicked ? "Shield deflecting spike…" : "Try it: send 300 requests at once";
    const btnW = ctx.measureText(btnTxt).width;
    ctx.fillText(btnTxt, -btnW / 2, 5);
    ctx.restore();

    // Left Stage: Live Rate-Limit Barrier + Ricocheting 429 Streaks
    fillRoundRect(ctx, 44, 132, 620, 584, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 13px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#64748b";
    ctx.fillText("LIVE TRAFFIC GATE  (200 OK vs 429 REJECTED)", 72, 168);

    const barrierX = 435;
    ctx.strokeStyle = clicked ? "#ff4d4f" : "#3b4454";
    ctx.lineWidth = clicked ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(barrierX, 200);
    ctx.lineTo(barrierX, 668);
    ctx.stroke();

    if (clicked) {
      ctx.fillStyle = "rgba(255, 77, 79, 0.14)";
      ctx.fillRect(barrierX - 18, 200, 36, 468);
    }

    ctx.font = "700 13px ui-monospace, Menlo, monospace";
    ctx.fillStyle = clicked ? "#ff4d4f" : "#94a3b8";
    ctx.fillText("100 req/s", barrierX - 36, 192);
    ctx.fillStyle = "#3dd9eb";
    ctx.fillText("clean traffic →", barrierX + 34, 192);

    // 32 horizontal request streaks (slightly calmer speed for visual clarity)
    if (clicked) {
      for (let i = 0; i < 32; i++) {
        const laneY = 222 + ((i * 19) % 428);
        const speed = 1.05 + (i % 5) * 0.09;
        const phase = (postClick * speed + i / 32) % 1;
        const rejected = i % 3 !== 0;

        if (rejected) {
          if (phase < 0.55) {
            const x = lerp(74, barrierX - 8, phase / 0.55);
            ctx.strokeStyle = "#ff4d4f";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x - 32, laneY);
            ctx.lineTo(x, laneY);
            ctx.stroke();
          } else {
            const dp = (phase - 0.55) / 0.45;
            const bx = barrierX - dp * 150;
            const by = laneY + (i % 2 === 0 ? -1 : 1) * dp * 75;
            ctx.strokeStyle = `rgba(255, 77, 79, ${1 - dp})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(bx + 18, by - (i % 2 === 0 ? -1 : 1) * 9);
            ctx.lineTo(bx, by);
            ctx.stroke();
            if (dp < 0.38) {
              ctx.font = "800 11px ui-monospace, monospace";
              ctx.fillStyle = `rgba(255, 77, 79, ${1 - dp * 2.4})`;
              ctx.fillText("429", barrierX - 34, laneY - 6);
            }
          }
        } else {
          const x = lerp(74, 636, phase);
          ctx.strokeStyle = "#3dd9eb";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x - 34, laneY);
          ctx.lineTo(x, laneY);
          ctx.stroke();
        }
      }
    }

    // Right Stage: Live Guards Telemetry & 30-Bar Histogram
    fillRoundRect(ctx, 684, 132, 552, 584, 18, "#0b0e14", "#1f2633", 1.5);
    ctx.font = "700 13px ui-monospace, Menlo, monospace";
    ctx.fillStyle = "#64748b";
    ctx.fillText("X-RAY GUARDS TELEMETRY", 712, 168);

    const rejCount = clicked ? Math.min(200, Math.round(easeOutExpo(postClick / 2.2) * 200)) : 0;
    ctx.font = "800 62px ui-monospace, Menlo, monospace";
    ctx.fillStyle = rejCount > 0 ? "#ff4d4f" : "#f5f5f5";
    ctx.fillText(String(rejCount), 712, 246);
    ctx.font = "500 17px system-ui, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("excess requests turned away in 5 seconds", 712, 278);

    // 30-bar vertical histogram
    const barAreaY = 472;
    const spikeProgress = clicked ? easeOutExpo(postClick / 1.5) : 0;
    for (let i = 0; i < 30; i++) {
      const bx = 712 + i * 16.5;
      const inBurstWindow = i >= 12;
      const greenH = inBurstWindow ? 54 : 26 + (i % 4) * 6;
      const redH = inBurstWindow ? Math.round((86 + ((i * 11) % 34)) * spikeProgress) : 0;

      fillRoundRect(ctx, bx, barAreaY - greenH, 11, greenH, 2, "#3dd9eb");
      if (redH > 0) {
        fillRoundRect(ctx, bx, barAreaY - greenH - redH - 2, 11, redH, 2, "#ff4d4f");
      }
    }

    fillRoundRect(ctx, 712, 512, 496, 168, 14, "#131823", "#232b3b", 1.5);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText("Why 429 protection matters", 734, 548);
    ctx.font = "400 15px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("• Shared Redis token bucket guards every gateway replica", 734, 582);
    ctx.fillText("• Normal users (≤100 req/s) keep watching at full speed", 734, 612);
    ctx.fillText("• Falls back to local memory automatically if Redis drops", 734, 642);

    if (!clicked) {
      drawCursor(ctx, 1070, 73, -1);
    } else if (postClick < 0.45) {
      drawCursor(ctx, 1070, 73, postClick / 0.45);
    }

    ctx.restore();
    return;
  }

  // Beat 3B (32.6 -> 37.4s, 4.8s): Star-Topology Fault Isolation
  const localT = t - 32.6;
  const enter = easeOutExpo(localT / 0.45);
  const tripped = localT >= 0.9;
  ctx.save();
  ctx.globalAlpha = enter;

  fillRoundRect(ctx, 44, 34, LOGICAL_W - 88, 78, 16, "#101319", "#242b38", 1.5);
  drawBadge(ctx, 64, 53, "CB", tripped ? "#ff4d4f" : "#3ddc97", 40, 40);
  ctx.font = "800 24px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("One Service Fails. The App Stays Up.", 120, 68);
  ctx.font = "500 15px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(
    "Star-topology gRPC: services never call each other, so faults never cascade",
    120,
    94
  );

  // Left: Star Topology Diagram (Gateway -> 4 independent RPCs)
  fillRoundRect(ctx, 44, 132, 620, 584, 18, "#0b0e14", "#1f2633", 1.5);
  const gwCenter: [number, number] = [354, 244];
  const rpcs = [
    { x: 132, code: "US", name: "user.rpc", ok: true },
    { x: 280, code: "VI", name: "video.rpc", ok: true },
    { x: 428, code: "IN", name: "interaction", ok: true },
    { x: 576, code: "CO", name: "comm.rpc", ok: !tripped },
  ];

  rpcs.forEach((r) => {
    ctx.strokeStyle = r.ok ? "rgba(61, 220, 151, 0.55)" : "rgba(255, 77, 79, 0.7)";
    ctx.lineWidth = r.ok ? 2.5 : 3;
    ctx.setLineDash(r.ok ? [] : [8, 6]);
    ctx.beginPath();
    ctx.moveTo(gwCenter[0], gwCenter[1] + 38);
    ctx.lineTo(r.x, 456);
    ctx.stroke();
    ctx.setLineDash([]);

    const col = r.ok ? "#3ddc97" : "#ff4d4f";
    fillRoundRect(ctx, r.x - 62, 456, 124, 128, 14, r.ok ? "#131922" : "#1c1215", col, 2);
    drawBadge(ctx, r.x - 20, 474, r.code, col, 40, 32);
    ctx.font = "700 14px ui-monospace, monospace";
    ctx.fillStyle = "#f5f5f5";
    const nw = ctx.measureText(r.name).width;
    ctx.fillText(r.name, r.x - nw / 2, 532);
    ctx.font = "800 12px ui-monospace, monospace";
    ctx.fillStyle = col;
    const st = r.ok ? "HEALTHY" : "PAUSED";
    const sw = ctx.measureText(st).width;
    ctx.fillText(st, r.x - sw / 2, 562);
  });

  fillRoundRect(ctx, gwCenter[0] - 132, gwCenter[1] - 38, 264, 76, 16, "#141a24", "#3dd9eb", 2);
  drawBadge(ctx, gwCenter[0] - 114, gwCenter[1] - 18, "GW", "#3dd9eb", 40, 36);
  ctx.font = "700 18px ui-monospace, monospace";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("gateway :8888", gwCenter[0] - 60, gwCenter[1] + 6);

  ctx.font = "500 14px ui-monospace, monospace";
  ctx.fillStyle = "#64748b";
  ctx.fillText("ZERO INTER-RPC CALLS  ·  FAILURES STAY ISOLATED", 142, 650);

  // Right: Safety Switches Panel
  fillRoundRect(ctx, 684, 132, 552, 584, 18, "#0b0e14", "#1f2633", 1.5);
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText("Safety switches (circuit breakers)", 712, 174);

  const cards = [
    {
      code: "IN",
      title: "Liking videos",
      sub: "interaction.rpc · 4.8 ms",
      state: "Healthy",
      tone: "#3ddc97",
    },
    {
      code: "VI",
      title: "Loading feeds",
      sub: "video.rpc · 14.2 ms",
      state: "Healthy",
      tone: "#3ddc97",
    },
    {
      code: "CO",
      title: "Notifications",
      sub: tripped ? "failed fast in <1 ms to protect gateway" : "communication.rpc · ok",
      state: tripped ? "Paused" : "Healthy",
      tone: tripped ? "#ff4d4f" : "#3ddc97",
    },
  ];
  cards.forEach((c, i) => {
    const cy = 204 + i * 114;
    fillRoundRect(
      ctx,
      712,
      cy,
      496,
      92,
      14,
      "#141923",
      c.state === "Paused" ? "#ff4d4f" : "#242c3b",
      1.5
    );
    drawBadge(ctx, 732, cy + 25, c.code, c.tone, 42, 42);
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.fillStyle = "#f5f5f5";
    ctx.fillText(c.title, 790, cy + 40);
    ctx.font = "400 14px system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(c.sub, 790, cy + 66);

    fillRoundRect(ctx, 1094, cy + 30, 94, 32, 16, c.tone);
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.fillStyle = "#000000";
    const stw = ctx.measureText(c.state).width;
    ctx.fillText(c.state, 1094 + (94 - stw) / 2, cy + 51);
  });

  fillRoundRect(ctx, 712, 574, 496, 106, 14, "rgba(61, 220, 151, 0.08)", "#3ddc97", 1.5);
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillStyle = "#3ddc97";
  ctx.fillText("Likes & video feeds stay 100% online", 736, 616);
  ctx.font = "400 14px system-ui, sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("go-zero circuit breakers cut off broken notification calls in", 736, 646);
  ctx.fillText("<1 ms instead of freezing the app.", 736, 666);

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
    const showVideo = isPlaying && (act === 0 || (act === 1 && t < 8.45) || (act === 4 && t < 43.2));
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

  const drawFrame = (t: number, act: number) => {
    const burstAge = burstTriggeredAt >= 0 ? Math.max(0, t - burstTriggeredAt) : -1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

    const activeVideo = video && videoReady && !videoFailed ? video : null;
    if (act === 0) renderAct0(ctx, t, activeVideo);
    else if (act === 1) renderAct1(ctx, t, activeVideo);
    else if (act === 2) renderAct2(ctx, t);
    else if (act === 3) renderAct3(ctx, t, burstAge);
    else renderAct4(ctx, t, activeVideo);

    ctx.restore();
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
