// Visor paso a paso en 2D para Pyraminx, Skewb, Megaminx y Square-1: muestra el puzzle
// desplegado después de cada movimiento, con los mismos controles que el cubo 3D.
import { useEffect, useMemo, useRef, useState } from "react";
import { Net } from "./CaseDiagram";
import { useI18n } from "./i18n";
import { SIM_SPEED } from "./puzzleStyle";
import { getSim, type SimId } from "./sim";
import type { Sq1 } from "./sim/square1";
import Square1Viewer3D from "./Square1Viewer3D";
import Viewer3D from "./Viewer3D";

// Puzzles que además se ven en 3D junto a la vista desplegada
const WITH_3D = new Set<SimId>(["pyraminx", "skewb", "megaminx", "square-1"]);

interface Props {
  puzzle: SimId;
  setup: string; // movimientos que crean el caso
  alg: string;   // algoritmo a reproducir
}

export default function StepViewer({ puzzle, setup, alg }: Props) {
  const { t, td } = useI18n();
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const timer = useRef<number | null>(null);

  // Estado tras cada movimiento (y las letras de la vista completa)
  const { toks, states, keys, view, error } = useMemo(() => {
    const sim = getSim(puzzle, "alg");
    try {
      const toks = sim.tokens(alg);
      const states = [sim.apply(sim.solved(), setup)];
      for (const tk of toks) states.push(sim.apply(states[states.length - 1], tk));
      return { toks, states, keys: states.map((s) => sim.key(s)), view: sim.view, error: "" };
    } catch (e) {
      return { toks: [] as string[], states: [] as unknown[], keys: [] as string[], view: sim.view, error: (e as Error).message };
    }
  }, [puzzle, setup, alg]);

  const stop = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  };

  // Al cambiar de caso o de algoritmo, volver al principio
  useEffect(() => { stop(); setPos(0); }, [puzzle, setup, alg]);
  useEffect(() => stop, []);

  const play = () => {
    stop();
    let k = pos >= toks.length ? 0 : pos;
    setPos(k);
    setPlaying(true);
    timer.current = window.setInterval(() => {
      k++;
      setPos(k);
      if (k >= toks.length) stop();
    }, 600 / (speed * SIM_SPEED));
  };
  const stepTo = (k: number) => { stop(); setPos(Math.max(0, Math.min(toks.length, k))); };

  return (
    <div className="viewer">
      <div className={"views" + (WITH_3D.has(puzzle) ? " two" : "")}>
        {WITH_3D.has(puzzle) && (puzzle === "square-1"
          ? <Square1Viewer3D states={states as Sq1[]} toks={toks} pos={pos} speed={speed} />
          : <Viewer3D puzzle={puzzle} keys={keys} toks={toks} pos={pos} speed={speed} />)}
        <div className="flat">{keys.length > 0 && <Net view={view} s={keys[pos]} fluid />}</div>
      </div>
      {WITH_3D.has(puzzle) && <p className="muted small">{t("case.drag3d")}</p>}
      {error && <p className="error">{td(error)}</p>}
      <div className="moves">
        {toks.map((tk, i) => (
          <button key={i} className={"mv" + (i < pos ? " done" : "") + (i === pos ? " next" : "")} onClick={() => stepTo(i + 1)}>
            {tk}
          </button>
        ))}
      </div>
      <div className="controls">
        <button onClick={() => stepTo(0)} title={t("viewer.start")}>⏮</button>
        <button onClick={() => stepTo(pos - 1)} title={t("viewer.back")}>◀</button>
        {playing ? (
          <button className="primary" onClick={stop}>{t("viewer.pause")}</button>
        ) : (
          <button className="primary" onClick={play}>{t("viewer.play")}</button>
        )}
        <button onClick={() => stepTo(pos + 1)} title={t("viewer.fwd")}>▶</button>
        <button onClick={() => stepTo(toks.length)} title={t("viewer.end")}>⏭</button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} title={t("viewer.speed")}>
          <option value={0.5}>{t("viewer.half")}</option>
          <option value={1}>1×</option>
          <option value={2}>2×</option>
        </select>
      </div>
    </div>
  );
}
