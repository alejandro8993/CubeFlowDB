// Visor 3D de los puzzles de pegatinas (Pyraminx, Skewb, Megaminx): anima cada giro moviendo las
// pegatinas de la capa que gira y, al acabar, pinta el estado que da el simulador (así coincide
// con la vista desplegada).
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { DARK, facelet, FIT, LETTER_COLORS, mat, MASK, seam, SHARP, SIM_SPEED } from "./puzzleStyle";
import { animate, makeScene, PREVIEW } from "./scene3d";
import { sticker, type SimId } from "./sim";
import { centroid, cross, dot, sub, unit, type V3 } from "./sim/geom";

interface Props {
  puzzle: SimId;
  keys: string[];  // colores (letras) de cada pegatina tras cada movimiento
  toks: string[];  // movimientos del algoritmo
  pos: number;     // movimientos ya hechos
  speed: number;
  preview?: boolean; // vista de la mezcla del cronómetro: gira sola
}

interface Api { paint: (k: string) => void; turn: (tok: string, ms: number, to: string) => void }

// Vista inicial (giro en x e y): que se vean bien la cara de arriba, la de delante y la de la derecha
const START: Partial<Record<SimId, [number, number]>> = {
  pyraminx: [0.3, -0.9],
  skewb: [0.5, -0.78],
  megaminx: [0.55, -0.63],
};

export default function Viewer3D({ puzzle, keys, toks, pos, speed, preview = false }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const last = useRef({ pos, keys });

  useEffect(() => {
    const P = sticker(puzzle);
    const [rx, ry] = START[puzzle] ?? [0.4, -0.7];
    const { root, fit, dispose } = makeScene(mount.current!, rx, ry, preview ? PREVIEW : {});

    // Cada hueco: un fondo oscuro un poco hundido y la pegatina de color encima
    const slots = P.facelets.map((f) => {
      const g = new THREE.Group();
      let n = unit(cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0])) as V3);
      if (dot(n, centroid(f.pts)) < 0) n = [-n[0], -n[1], -n[2]];
      const back = facelet(f.pts.map((p) => new THREE.Vector3(...p)), DARK, 1, 0);
      back.position.set(-n[0] * 0.03, -n[1] * 0.03, -n[2] * 0.03);
      const front = facelet(f.pts.map((p) => new THREE.Vector3(...p)), MASK, FIT, puzzle === "megaminx" ? 0.25 : SHARP);
      g.add(back, front);
      root.add(g);
      return { g, front, back };
    });
    fit();

    const paint = (k: string) => slots.forEach((s, i) => { const c = LETTER_COLORS[k[i]] ?? MASK; s.front.material = mat(c); s.back.material = mat(seam(c)); });
    let finish: (() => void) | null = null;
    const turn = (tok: string, ms: number, to: string) => {
      finish?.(); // si había un giro a medias, se termina de golpe
      const t = P.turn(tok);
      const axis = new THREE.Vector3(...t.axis).normalize();
      const pivot = new THREE.Group();
      root.add(pivot);
      const moving = slots.filter((_, i) => t.sel(P.facelets[i], i));
      moving.forEach((s) => pivot.attach(s.g));
      finish = animate(ms, (k) => pivot.quaternion.setFromAxisAngle(axis, t.angle * k), () => {
        pivot.quaternion.identity();
        pivot.updateMatrixWorld(true);
        moving.forEach((s) => root.attach(s.g));
        root.remove(pivot);
        paint(to);
        finish = null;
      });
    };
    api.current = { paint, turn };
    paint(last.current.keys[last.current.pos] ?? "");

    return () => { finish?.(); dispose(); api.current = null; };
  }, [puzzle]);

  // Un paso adelante se anima; cualquier otro salto se pinta directamente
  useEffect(() => {
    const prev = last.current;
    last.current = { pos, keys };
    const a = api.current;
    if (!a || !keys.length) return;
    if (prev.keys === keys && pos === prev.pos + 1 && toks[prev.pos]) a.turn(toks[prev.pos], 450 / (speed * SIM_SPEED), keys[pos]);
    else a.paint(keys[pos]);
  }, [pos, keys, toks, speed]);

  return <div ref={mount} className="solid" />;
}
