import { useEffect, useRef, type RefObject } from "react";
import type {
  PanflowActIndex,
  PanflowSceneController,
} from "../vendor/project-scenes/panflow-scene";
import type { ReelzeroSceneController } from "../vendor/project-scenes/reelzero-controller";
import type {
  TelegraphActIndex,
  TelegraphSceneController,
} from "../vendor/project-scenes/telegraph-scene";

export type PreviewId = "reelzero" | "telegraph-rl" | "panflow";

type SceneController =
  | ReelzeroSceneController
  | TelegraphSceneController
  | PanflowSceneController;

export interface ProjectSceneCanvasProps {
  previewId: PreviewId;
  initialAct: number;
  playing: boolean;
  actRequest: { act: number; seq: number };
  replaySeq: number;
  glueGuardSeq: number;
  burstSeq: number;
  chaosSeq: number;
  onActChange: (act: number) => void;
  onCaptionChange?: (caption: string) => void;
  progressElRef: RefObject<HTMLDivElement | null>;
  onWebglFail: () => void;
}

export default function ProjectSceneCanvas({
  previewId,
  initialAct,
  playing,
  actRequest,
  replaySeq,
  glueGuardSeq,
  burstSeq,
  chaosSeq,
  onActChange,
  onCaptionChange,
  progressElRef,
  onWebglFail,
}: ProjectSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);

  const initialActRef = useRef(initialAct);
  const playingRef = useRef(playing);
  const onActChangeRef = useRef(onActChange);
  const onCaptionChangeRef = useRef(onCaptionChange);
  const onWebglFailRef = useRef(onWebglFail);

  playingRef.current = playing;
  onActChangeRef.current = onActChange;
  onCaptionChangeRef.current = onCaptionChange;
  onWebglFailRef.current = onWebglFail;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let initialized = false;
    let ctrl: SceneController | null = null;
    let lastCaption = "";

    const updateProgress = (progress: number) => {
      if (!progressElRef.current) return;
      const pct = Math.max(0, Math.min(100, progress * 100));
      progressElRef.current.style.width = `${pct.toFixed(2)}%`;
    };

    (async () => {
      if (previewId === "reelzero") {
        const { createReelzeroScene } = await import(
          "../vendor/project-scenes/reelzero-controller"
        );
        if (cancelled) return;
        ctrl = createReelzeroScene(canvas, {
          onActChange: (nextAct) => {
            if (initialized) onActChangeRef.current(nextAct);
          },
          onFrame: (frame) => {
            updateProgress(frame.progress);
            if (frame.caption !== lastCaption) {
              lastCaption = frame.caption;
              onCaptionChangeRef.current?.(frame.caption);
            }
          },
        });
      } else if (previewId === "panflow") {
        const { createPanflowScene } = await import(
          "../vendor/project-scenes/panflow-scene"
        );
        if (cancelled) return;
        ctrl = createPanflowScene(canvas, {
          onActChange: (nextAct) => {
            if (initialized) onActChangeRef.current(nextAct);
          },
          onFrame: (frame) => {
            updateProgress(frame.progress);
            if (frame.caption !== lastCaption) {
              lastCaption = frame.caption;
              onCaptionChangeRef.current?.(frame.caption);
            }
          },
        });
      } else {
        const { createTelegraphScene } = await import(
          "../vendor/project-scenes/telegraph-scene"
        );
        if (cancelled) return;
        ctrl = createTelegraphScene(canvas, {
          onActChange: (nextAct) => {
            if (initialized) onActChangeRef.current(nextAct);
          },
          onFrame: (frame) => {
            updateProgress(frame.progress);
            if (frame.caption !== lastCaption) {
              lastCaption = frame.caption;
              onCaptionChangeRef.current?.(frame.caption);
            }
          },
        });
      }

      if (!ctrl) {
        if (!cancelled) onWebglFailRef.current();
        return;
      }

      if (cancelled) {
        ctrl.dispose();
        ctrl = null;
        return;
      }

      initialized = true;
      controllerRef.current = ctrl;

      if (initialActRef.current > 0) {
        ctrl.setAct(initialActRef.current as TelegraphActIndex & PanflowActIndex);
      }
      ctrl.setPlaying(playingRef.current);
    })();

    return () => {
      cancelled = true;
      ctrl?.dispose();
      ctrl = null;
      controllerRef.current = null;
    };
  }, [previewId, progressElRef]);

  useEffect(() => {
    controllerRef.current?.setPlaying(playing);
  }, [playing]);

  useEffect(() => {
    if (actRequest.seq === 0) return;
    controllerRef.current?.setAct(actRequest.act as TelegraphActIndex & PanflowActIndex);
  }, [actRequest]);

  useEffect(() => {
    if (replaySeq === 0) return;
    controllerRef.current?.replay();
  }, [replaySeq]);

  useEffect(() => {
    if (glueGuardSeq === 0) return;
    const ctrl = controllerRef.current;
    if (ctrl && "triggerGlueGuard" in ctrl) {
      ctrl.triggerGlueGuard();
    }
  }, [glueGuardSeq]);

  useEffect(() => {
    if (burstSeq === 0) return;
    const ctrl = controllerRef.current;
    if (ctrl && "triggerBurst" in ctrl) {
      ctrl.triggerBurst();
    }
  }, [burstSeq]);

  useEffect(() => {
    if (chaosSeq === 0) return;
    const ctrl = controllerRef.current;
    if (ctrl && "triggerChaos" in ctrl) {
      ctrl.triggerChaos();
    }
  }, [chaosSeq]);

  return (
    <canvas
      ref={canvasRef}
      className="preview__canvas preview__canvas--flat"
      aria-label={`${previewId} interactive preview`}
    />
  );
}
