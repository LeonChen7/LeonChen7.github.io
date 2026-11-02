import { useEffect, useRef } from "react";
import { OceanEngine } from "../vendor/ascii-sharks/engine";

/**
 * Sharks and schools of fish, drawn in ASCII, swimming behind the whole page.
 * The engine draws light-on-black; the canvas is inverted and faded in CSS
 * (.ocean) so it reads as faint ink on the white page. It follows the cursor
 * and splashes on click, stops when the tab is hidden, and shows a still frame
 * to people who ask their system for less motion.
 */
export function SharkBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new OceanEngine(canvas);
    return () => engine.destroy();
  }, []);
  return <canvas ref={canvasRef} aria-hidden="true" className="ocean" />;
}
