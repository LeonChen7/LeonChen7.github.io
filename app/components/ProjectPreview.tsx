import { useReducedMotion } from "motion/react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PreviewId } from "./ProjectSceneCanvas";

export type { PreviewId } from "./ProjectSceneCanvas";

const ProjectSceneCanvas = lazy(() => import("./ProjectSceneCanvas"));

interface ActMeta {
  label: string;
  caption: string;
}

interface PreviewConfig {
  bg: string;
  frameTone?: "light" | "cool";
  acts: ActMeta[];
}

const PREVIEW_CONFIG: Record<PreviewId, PreviewConfig> = {
  reelzero: {
    bg: "#05070b",
    acts: [
      {
        label: "01",
        caption: "Short-video app built from scratch: vertical feed, social graph & live X-ray mode",
      },
      {
        label: "02",
        caption: "Instant Like (11.1 ms) · Saves to Redis memory first so users never wait for MySQL",
      },
      {
        label: "03",
        caption: "Behind the scenes · Kafka trending, 5s MySQL batch syncer & 1,284-follower fan-out in 41 ms",
      },
      {
        label: "04",
        caption: "Traffic spike shield & fault isolation · 300-req 429 burst guard + isolated RPC circuit breakers",
      },
      {
        label: "05",
        caption: "Smart feed · 3-way recall & Kafka playback feedback across 4 isolated go-zero services",
      },
    ],
  },
  "telegraph-rl": {
    bg: "#f4ecdc",
    frameTone: "light",
    acts: [
      {
        label: "01",
        caption: "The challenge · Squeeze an 89-word story into 12 words, or the hard gate voids reward to 0.00",
      },
      {
        label: "02",
        caption: "No reward model · A frozen LLM answers 5 quiz questions from the telegram, then GRPO ranks 4 drafts",
      },
      {
        label: "03",
        caption: "Too loose (reward hacking) · RL deletes spaces to cheat 18w as 5/12, caught by glue_guard",
      },
      {
        label: "04",
        caption: "Too strict (metric bias) · Strict SQuAD F1 penalizes valid abbreviations like 31km → tracked via Lenient F1",
      },
      {
        label: "05",
        caption: "telegraph-rl · 12-word benchmark & PyTorch-from-scratch Qwen3, LoRA, SFT, GRPO, DPO & PPO",
      },
    ],
  },
  panflow: {
    bg: "#eef3f8",
    frameTone: "cool",
    acts: [
      {
        label: "01",
        caption: "Above the waterline: HTTP 200 OK · Below: hidden tool crashes & 5× token snowball",
      },
      {
        label: "02",
        caption: "Sifting the dirty stream · Quarantine poison & dupes, recover 45m late spans & trip the 5% breaker",
      },
      {
        label: "03",
        caption: "The midnight deploy trap · Catch a +18% prompt drift while SCD2 locks 10 / 10 midnight sessions to pv_v1",
      },
      {
        label: "04",
        caption: "The RL flywheel · Turn failed → fixed agent retries into GRPO Parquet pairs over shared Iceberg",
      },
      {
        label: "05",
        caption: "panflow (in progress) · Local-first LLM agent observability lakehouse & automated RL data flywheel",
      },
    ],
  },
};

interface Props {
  previewId: PreviewId;
  title: string;
  meta?: string;
  status?: string;
}

export function ProjectPreview({ previewId, title, meta, status }: Props) {
  const config = PREVIEW_CONFIG[previewId];
  const reduceMotion = useReducedMotion();

  const [playing, setPlaying] = useState(() => !reduceMotion);
  const [act, setAct] = useState(0);
  const [dynamicCaption, setDynamicCaption] = useState<string | null>(null);
  const [actRequest, setActRequest] = useState({ act: 0, seq: 0 });
  const [replaySeq, setReplaySeq] = useState(0);
  const [glueGuardSeq, setGlueGuardSeq] = useState(0);
  const [burstSeq, setBurstSeq] = useState(0);
  const [chaosSeq, setChaosSeq] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const progressElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded]);

  const selectAct = (idx: number) => {
    setAct(idx);
    setDynamicCaption(null);
    setActRequest((prev) => ({ act: idx, seq: prev.seq + 1 }));
  };

  const handleReplay = () => {
    setPlaying(true);
    setAct(0);
    setDynamicCaption(null);
    setReplaySeq((n) => n + 1);
  };

  const handleGlueGuard = () => {
    setPlaying(true);
    setAct(2);
    setDynamicCaption(null);
    setGlueGuardSeq((n) => n + 1);
  };

  const handleBurst = () => {
    setPlaying(true);
    setAct(3);
    setDynamicCaption(null);
    setBurstSeq((n) => n + 1);
  };

  const handleChaos = () => {
    setPlaying(true);
    setAct(1);
    setDynamicCaption(null);
    setChaosSeq((n) => n + 1);
  };

  const activeAct = config.acts[act] ?? config.acts[0];
  const caption = dynamicCaption ?? activeAct.caption;
  const frameClass =
    config.frameTone === "cool"
      ? "preview__frame preview__frame--light preview__frame--cool"
      : config.frameTone === "light"
        ? "preview__frame preview__frame--light"
        : "preview__frame";

  const renderStage = (isLightbox: boolean) => (
    <>
      <div className={frameClass} style={{ background: config.bg }}>
        {webglFailed ? (
          <div className="preview__fallback">canvas preview unavailable in this browser</div>
        ) : (
          <Suspense fallback={<div className="preview__fallback">loading preview…</div>}>
            <ProjectSceneCanvas
              key={isLightbox ? "lightbox" : "inline"}
              previewId={previewId}
              initialAct={act}
              playing={playing}
              actRequest={actRequest}
              replaySeq={replaySeq}
              glueGuardSeq={glueGuardSeq}
              burstSeq={burstSeq}
              chaosSeq={chaosSeq}
              onActChange={setAct}
              onCaptionChange={setDynamicCaption}
              progressElRef={progressElRef}
              onWebglFail={() => setWebglFailed(true)}
            />
          </Suspense>
        )}
        <div className="preview__progress" aria-hidden="true">
          <div ref={progressElRef} className="preview__progress-fill" />
        </div>
      </div>

      <p className="preview__caption">
        <span className="preview__index">{activeAct.label}</span>
        {caption}
      </p>

      <div className="preview__bar">
        <div className="preview__acts" role="group" aria-label="Scene acts">
          {config.acts.map((item, idx) => (
            <button
              key={item.label}
              type="button"
              className={idx === act ? "preview__btn is-active" : "preview__btn"}
              aria-current={idx === act ? "step" : undefined}
              onClick={() => selectAct(idx)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="preview__actions">
          {previewId === "telegraph-rl" && act === 2 && (
            <button
              type="button"
              className="preview__btn preview__btn--accent"
              onClick={handleGlueGuard}
            >
              glue_guard
            </button>
          )}
          {previewId === "reelzero" && act === 3 && (
            <button
              type="button"
              className="preview__btn preview__btn--accent"
              onClick={handleBurst}
            >
              burst 300
            </button>
          )}
          {previewId === "panflow" && act === 1 && (
            <button
              type="button"
              className="preview__btn preview__btn--accent"
              onClick={handleChaos}
            >
              chaos drill
            </button>
          )}
          <button
            type="button"
            className="preview__btn"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? "pause" : "play"}
          </button>
          <button type="button" className="preview__btn" onClick={handleReplay}>
            replay
          </button>
          {!isLightbox && (
            <button
              type="button"
              className="preview__btn"
              onClick={() => setExpanded(true)}
            >
              expand
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      <div className="preview">
        {expanded ? (
          <div className="preview__frame preview__frame--placeholder">
            viewing expanded preview
          </div>
        ) : (
          renderStage(false)
        )}
      </div>

      {expanded &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`${title} interactive preview`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setExpanded(false);
            }}
          >
            <div className="lightbox__panel">
              <div className="lightbox__header">
                <div className="lightbox__title">
                  <strong>{title}</strong>
                  {status && <span className="project__status">{status}</span>}
                  {meta && <span className="muted">{meta}</span>}
                </div>
                <div className="preview__actions">
                  <button
                    type="button"
                    className="preview__btn"
                    onClick={() => setExpanded(false)}
                  >
                    esc · close
                  </button>
                </div>
              </div>
              {renderStage(true)}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
