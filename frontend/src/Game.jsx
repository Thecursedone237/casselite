import { useEffect, useRef } from "react";
import { createEngine, W, H } from "./engine.js";

export default function Game({ levels, onEnd }) {
  const ref = useRef(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    const engine = createEngine(ref.current, levels, (r) => endRef.current(r));
    return () => engine.destroy();
  }, [levels]);

  return <canvas ref={ref} width={W} height={H} className="game" />;
}
