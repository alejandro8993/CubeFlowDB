// Puzzle en 3D con la mezcla del cronómetro ya hecha: gira solo, como en la portada, y se puede
// girar a mano como en el simulador. Colores WCA (blanco arriba, verde delante).
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { parse, type Move } from "./moves";
import { makeCubie } from "./puzzleStyle";
import { makeScene, PREVIEW } from "./scene3d";
import { getSim, type SimId } from "./sim";
import type { Sq1 } from "./sim/square1";
import Square1Viewer3D from "./Square1Viewer3D";
import Viewer3D from "./Viewer3D";

const NO_TOKS: string[] = [];
const CUBES: Partial<Record<SimId, number>> = { "2x2": 2, "3x3": 3, "4x4": 4, "5x5": 5 };

// 2x2 a 5x5: piezas de verdad, como en el simulador, colocadas con los giros de la mezcla
function Cube3D({ n, scramble }: { n: number; scramble: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const show = useRef<((alg: string) => void) | null>(null);

  useEffect(() => {
    const { root, fit, dispose } = makeScene(mount.current!, 0.5, -0.6, PREVIEW);
    const step = 3 / n, off = (n - 1) / 2;
    const idx = (v: number) => Math.round(v / step + off);
    let cubies: THREE.Mesh[] = [];

    const turn = (m: Move) => {
      const pivot = new THREE.Group();
      root.add(pivot);
      const group = cubies.filter((c) => m.layers.includes(idx(c.position[m.axis])));
      group.forEach((c) => pivot.attach(c));
      pivot.rotation[m.axis] = m.angle;
      pivot.updateMatrixWorld(true);
      group.forEach((c) => {
        root.attach(c);
        c.position.set((idx(c.position.x) - off) * step, (idx(c.position.y) - off) * step, (idx(c.position.z) - off) * step);
        // orientación redondeada a giros exactos de 90° para que no se acumulen errores
        const r = new THREE.Matrix4().makeRotationFromQuaternion(c.quaternion);
        r.elements.forEach((v, i) => { if (i % 4 !== 3 && i < 12) r.elements[i] = Math.round(v); });
        c.quaternion.setFromRotationMatrix(r);
      });
      root.remove(pivot);
    };

    show.current = (alg) => {
      root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      root.clear();
      cubies = [];
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++)
          for (let z = 0; z < n; z++) {
            if (x > 0 && x < n - 1 && y > 0 && y < n - 1 && z > 0 && z < n - 1) continue;
            const m = makeCubie(n, x, y, z);
            root.add(m);
            cubies.push(m);
          }
      try { parse(alg, n).forEach(turn); } catch { /* mezcla no válida: se queda resuelto */ }
    };
    show.current("");
    fit();
    return () => { show.current = null; dispose(); };
  }, [n]);

  useEffect(() => { show.current?.(scramble); }, [n, scramble]);

  return <div ref={mount} className="solid" />;
}

export default function Scramble3D({ puzzle, scramble }: { puzzle: SimId; scramble: string }) {
  const n = CUBES[puzzle];
  const state = useMemo(() => {
    if (n) return null;
    try {
      const sim = getSim(puzzle, "wca");
      const s = sim.apply(sim.solved(), scramble);
      return { s, keys: [sim.key(s)] };
    } catch { return null; }
  }, [puzzle, scramble, n]);
  const states = useMemo(() => (state ? [state.s as Sq1] : []), [state]);

  if (n) return <Cube3D key={n} n={n} scramble={scramble} />;
  if (!state) return null;
  if (puzzle === "square-1") return <Square1Viewer3D states={states} toks={NO_TOKS} pos={0} speed={1} preview />;
  return <Viewer3D key={puzzle} puzzle={puzzle} keys={state.keys} toks={NO_TOKS} pos={0} speed={1} preview />;
}
