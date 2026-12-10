import { useMemo, useState } from "react";
import { useBlogLang, type BlogLang } from "../../lib/blogLang";

type ServiceId = "auth" | "billing" | "search";

interface ConfigRow {
  id: ServiceId;
  file: string;
  keyVec: [number, number];
  defaultVal: number;
}

const norm = (x: number, y: number): [number, number] => {
  const n = Math.hypot(x, y);
  return [x / n, y / n];
};

// Correlated service keys inside a 2D subspace (cosine similarity ~0.93 between billing and auth/search)
const CONFIGS: ConfigRow[] = [
  { id: "auth", file: "auth/config.yaml", keyVec: norm(0.93, -0.36), defaultVal: 30 },
  { id: "billing", file: "billing/config.yaml", keyVec: [1, 0], defaultVal: 5 },
  { id: "search", file: "search/config.yaml", keyVec: norm(0.93, 0.36), defaultVal: 120 },
];

const MAX_SEC = 150;

function siluGrad(z: number): [number, number] {
  const s = 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));
  const a = z * s;
  return [a, s + a * (1 - s)];
}

function solveLinearOLS(keys: [number, number][], targets: number[]): [number, number] {
  let a = 1e-6;
  let b = 0;
  let d = 1e-6;
  let r1 = 0;
  let r2 = 0;
  for (let i = 0; i < keys.length; i++) {
    const [k1, k2] = keys[i];
    const v = targets[i];
    a += k1 * k1;
    b += k1 * k2;
    d += k2 * k2;
    r1 += k1 * v;
    r2 += k2 * v;
  }
  const det = a * d - b * b;
  if (Math.abs(det) < 1e-12) return [0, 0];
  return [(d * r1 - b * r2) / det, (-b * r1 + a * r2) / det];
}

function trainTinyMlp(keys: [number, number][], targets: number[]): number[] {
  const h = 12;
  const W1: [number, number][] = [];
  const b1: number[] = [];
  const W2: number[] = [];
  const mW1: [number, number][] = [];
  const mb1: number[] = [];
  const mW2: number[] = [];

  for (let j = 0; j < h; j++) {
    const th = -0.9 + (j / (h - 1)) * 1.8;
    W1.push([4.2 * Math.cos(th), 4.2 * Math.sin(th)]);
    b1.push(-3.6 + ((j % 3) - 1) * 0.45);
    W2.push((j % 2 === 0 ? 1 : -1) * 0.05);
    mW1.push([0, 0]);
    mb1.push(0);
    mW2.push(0);
  }

  const n = keys.length;
  for (let st = 0; st < 220; st++) {
    const gW1: [number, number][] = Array.from({ length: h }, () => [0, 0]);
    const gb1 = new Array<number>(h).fill(0);
    const gW2 = new Array<number>(h).fill(0);

    for (let i = 0; i < n; i++) {
      const aA = new Array<number>(h);
      const daA = new Array<number>(h);
      let pred = 0;
      for (let j = 0; j < h; j++) {
        [aA[j], daA[j]] = siluGrad(W1[j][0] * keys[i][0] + W1[j][1] * keys[i][1] + b1[j]);
        pred += W2[j] * aA[j];
      }
      const err = (pred - targets[i]) / n;
      for (let j = 0; j < h; j++) {
        gW2[j] += err * aA[j];
        const dz = err * W2[j] * daA[j];
        gb1[j] += dz;
        gW1[j][0] += dz * keys[i][0];
        gW1[j][1] += dz * keys[i][1];
      }
    }

    for (let j = 0; j < h; j++) {
      mW2[j] = 0.8 * mW2[j] + gW2[j];
      mb1[j] = 0.8 * mb1[j] + gb1[j];
      mW1[j][0] = 0.8 * mW1[j][0] + gW1[j][0];
      mW1[j][1] = 0.8 * mW1[j][1] + gW1[j][1];
      W2[j] -= 0.14 * mW2[j];
      b1[j] -= 0.14 * mb1[j];
      W1[j][0] -= 0.14 * mW1[j][0];
      W1[j][1] -= 0.14 * mW1[j][1];
    }
  }

  return keys.map((k) => {
    let pred = 0;
    for (let j = 0; j < h; j++) {
      pred += W2[j] * siluGrad(W1[j][0] * k[0] + W1[j][1] * k[1] + b1[j])[0];
    }
    return pred * MAX_SEC;
  });
}

const COPY: Record<
  BlogLang,
  {
    figTitle: string;
    queryLabel: string;
    sliderLabel: string;
    kvNote: string;
    linNote: string;
    mlpNote: string;
    truthTag: string;
    errTag: string;
    caption: string;
  }
> = {
  en: {
    figTitle: "fig 0 · warm-up: config collision",
    queryLabel: "query",
    sliderLabel: "edit search.timeout",
    kvNote: "O(t) lookup",
    linNote: "O(1) flat state",
    mlpNote: "O(1) folded state",
    truthTag: "truth",
    errTag: "err",
    caption:
      "Real linear OLS vs. tiny TTT-MLP over three correlated service keys (cosine ~0.93). Drag search.timeout and watch TTT-Linear drag billing.timeout along with it, while TTT-MLP separates them cleanly.",
  },
  zh: {
    figTitle: "引子 · 实测：同名配置串台",
    queryLabel: "查询",
    sliderLabel: "拖动修改 search.timeout",
    kvNote: "O(t) 原文查表",
    linNote: "O(1) 线性平板",
    mlpNote: "O(1) 折叠曲面",
    truthTag: "真值",
    errTag: "误差",
    caption:
      "后台运行真实的线性最小二乘与迷你 TTT-MLP（3 个语义向量余弦相似度约 0.93）。拖动 search.timeout，你会亲眼看到 TTT-Linear 把 billing.timeout 的 5s 生生拽偏，而 TTT-MLP 稳稳隔离。",
  },
};

export function ConfigShadowingWidget() {
  const { lang } = useBlogLang();
  const t = COPY[lang];

  const [queryId, setQueryId] = useState<ServiceId>("billing");
  const [searchSec, setSearchSec] = useState<number>(120);

  const { truths, linPreds, mlpPreds } = useMemo(() => {
    const keys = CONFIGS.map((c) => c.keyVec);
    const secs = [30, 5, searchSec];
    const scaled = secs.map((s) => s / MAX_SEC);
    const wLin = solveLinearOLS(keys, scaled);
    const lPreds = keys.map((k) => (wLin[0] * k[0] + wLin[1] * k[1]) * MAX_SEC);
    const mPreds = trainTinyMlp(keys, scaled);
    return { truths: secs, linPreds: lPreds, mlpPreds: mPreds };
  }, [searchSec]);

  const idx = CONFIGS.findIndex((c) => c.id === queryId);
  const truth = truths[idx];
  const linVal = linPreds[idx];
  const mlpVal = mlpPreds[idx];

  const models = [
    { name: "KV Cache", note: t.kvNote, val: truth },
    { name: "TTT-Linear", note: t.linNote, val: linVal },
    { name: "TTT-MLP (SiLU)", note: t.mlpNote, val: mlpVal },
  ];

  const truthPct = Math.max(0, Math.min(100, (truth / MAX_SEC) * 100));

  return (
    <figure className="ttt-fig">
      <div className="ttt-fig__head">
        <span>{t.figTitle}</span>
        <div className="ttt-fig__group" role="group" aria-label={t.queryLabel}>
          <span className="muted">{t.queryLabel}:</span>
          {CONFIGS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={queryId === c.id ? "ttt-fig__btn is-active" : "ttt-fig__btn"}
              aria-pressed={queryId === c.id}
              onClick={() => setQueryId(c.id)}
            >
              {c.id}
            </button>
          ))}
        </div>
      </div>

      <div className="ttt-fig__stage">
        <div className="ttt-sim">
          <div className="ttt-sim__files">
            {CONFIGS.map((c, i) => {
              const sec = truths[i];
              const isSelected = c.id === queryId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setQueryId(c.id)}
                  className={isSelected ? "ttt-sim__file is-selected" : "ttt-sim__file"}
                >
                  <span>{c.file}</span>
                  <span>timeout = {sec}s</span>
                </button>
              );
            })}
          </div>

          <div className="ttt-sim__control">
            <label htmlFor="ttt-search-timeout" className="muted">
              {t.sliderLabel}
            </label>
            <input
              id="ttt-search-timeout"
              type="range"
              min={10}
              max={150}
              step={5}
              value={searchSec}
              className="ttt-fig__range"
              onChange={(e) => setSearchSec(Number(e.target.value))}
            />
            <span className="ink">{searchSec}s</span>
          </div>

          <div className="ttt-sim__rows">
            {models.map((m) => {
              const err = m.val - truth;
              const absErr = Math.abs(err);
              const good = absErr < 2.0;
              const barPct = Math.max(0, Math.min(100, (m.val / MAX_SEC) * 100));
              const sign = err >= 0 ? "+" : "-";
              return (
                <div key={m.name} className="ttt-sim__row">
                  <div className="ttt-sim__label">
                    <span className="ink">{m.name}</span>
                    <span className="muted">{m.note}</span>
                  </div>
                  <div className="ttt-sim__track" aria-hidden="true">
                    <div
                      className="ttt-sim__fill"
                      style={{
                        width: `${barPct.toFixed(1)}%`,
                        background: good ? "#0c718c" : "#c9362b",
                      }}
                    />
                    <div
                      className="ttt-sim__truth"
                      style={{ left: `${truthPct.toFixed(1)}%` }}
                      title={`${t.truthTag} ${truth}s`}
                    />
                  </div>
                  <div className="ttt-sim__val">
                    <span className="ink">{m.val.toFixed(1)}s</span>
                    <span style={{ color: good ? "#0c718c" : "#c9362b" }}>
                      ({t.errTag} {sign}
                      {absErr.toFixed(1)}s)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <figcaption className="ttt-fig__caption">{t.caption}</figcaption>
    </figure>
  );
}
